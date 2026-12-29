import {
  DatePicker,
  DatePickerInput,
  Dropdown,
  Modal,
} from '@bahmni/design-system';
import {
  createVisitForPatient,
  formatDateTime,
  getDocumentTypes,
  getFormattedError,
  getVisitTypes,
  getVisits,
  VisitType,
} from '@bahmni/services';
import {
  ConfirmationModal,
  DocumentUpload,
  getDefaultDocumentType,
  revokeDocumentPreview,
  useActivePractitioner,
  useNotification,
} from '@bahmni/widgets';
import type { DocumentEntry } from '@bahmni/widgets';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Period } from 'fhir/r4';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BAHMNI_PATIENT_DOCUMENTS_NAMESPACE } from '../constants/app';
import {
  DocumentSaveInput,
  saveVisitDocuments,
  VisitDocumentSaveResult,
} from '../services/visitDocumentSaveService';
import {
  findOverlappingVisit,
  isEndBeforeStart,
  isFutureDay,
  toVisitPeriod,
} from './addVisitUtils';
import styles from './styles/AddVisitPanel.module.scss';

interface AddVisitPanelProps {
  open: boolean;
  patientUuid: string;
  documentEncounterType: { uuid: string; name: string };
  topLevelConcept?: string | null;
  defaultOption?: string | null;
  onClose: () => void;
  onSaved: () => void;
}

interface VisitTypeOption {
  id: string;
  label: string;
}

interface CreatedVisit {
  uuid: string;
  period: Period;
}

interface FormErrors {
  visitType?: string;
  startDate?: string;
  endDate?: string;
  overlap?: string;
}

const toDocumentSaveInput = (entry: DocumentEntry): DocumentSaveInput => ({
  id: entry.id,
  files: entry.files.map((file) => ({
    id: file.id,
    file: file.file,
    fileName: file.fileName,
    contentType: file.contentType,
    uploadedUrl: file.uploadedUrl,
  })),
  documentType: entry.documentType,
  note: entry.note,
});

const documentsWithFiles = (entries: DocumentEntry[]) =>
  entries.filter((entry) => entry.files.length > 0);

const hasUserInput = (
  visitType: VisitType | null,
  startDate: Date | null,
  endDate: Date | null,
  entries: DocumentEntry[],
) =>
  !!visitType ||
  !!startDate ||
  !!endDate ||
  entries.some((entry) => entry.files.length > 0 || entry.note.trim() !== '');

// The overlap guard must see every visit, not just the server's default page, because the panel
// allows arbitrarily backdated start dates. Fetch one page far larger than any real visit history.
// ponytail: large _count instead of offset paging; switch to getPatientEncounters-style paging if a
// server caps _count below a patient's total visit count.
const VISIT_OVERLAP_FETCH_LIMIT = 1000;

export const AddVisitPanel: React.FC<AddVisitPanelProps> = ({
  open,
  patientUuid,
  documentEncounterType,
  topLevelConcept,
  defaultOption,
  onClose,
  onSaved,
}) => {
  const { t } = useTranslation(BAHMNI_PATIENT_DOCUMENTS_NAMESPACE);
  const { addNotification } = useNotification();
  const { practitioner } = useActivePractitioner();
  const queryClient = useQueryClient();

  const [visitType, setVisitType] = useState<VisitType | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [entries, setEntries] = useState<DocumentEntry[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [createdVisit, setCreatedVisit] = useState<CreatedVisit | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDiscardOpen, setIsDiscardOpen] = useState(false);

  const { data: visitTypes } = useQuery({
    queryKey: ['visitTypes'],
    queryFn: getVisitTypes,
    staleTime: 5 * 60 * 1000,
  });

  const {
    data: visits,
    isLoading: areVisitsLoading,
    error: visitsError,
  } = useQuery({
    queryKey: ['patientVisitsForOverlap', patientUuid],
    queryFn: () => getVisits(patientUuid, undefined, VISIT_OVERLAP_FETCH_LIMIT),
    enabled: open,
  });

  const { data: documentTypes, error: documentTypesError } = useQuery({
    queryKey: ['documentTypes', topLevelConcept],
    queryFn: () => getDocumentTypes(topLevelConcept!),
    enabled: !!topLevelConcept,
  });

  const visitTypeOptions = useMemo<VisitTypeOption[]>(
    () =>
      Object.entries(visitTypes?.visitTypes ?? {}).map(([name, uuid]) => ({
        id: uuid,
        label: name,
      })),
    [visitTypes],
  );

  const selectedVisitTypeOption = useMemo(
    () =>
      visitTypeOptions.find((option) => option.id === visitType?.uuid) ?? null,
    [visitTypeOptions, visitType],
  );

  const documentUploadConfig = useMemo(
    () =>
      topLevelConcept
        ? {
            attributes: [{ name: 'documentType', required: false }],
            metadata: { documentTypeConceptName: topLevelConcept },
          }
        : undefined,
    [topLevelConcept],
  );
  const defaultDocumentType = useMemo(
    () => getDefaultDocumentType(documentTypes ?? [], defaultOption),
    [documentTypes, defaultOption],
  );

  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) {
      setVisitType(null);
      setStartDate(null);
      setEndDate(null);
      setEntries([]);
      setErrors({});
      setCreatedVisit(null);
      setIsSaving(false);
      setIsDiscardOpen(false);
    }
    wasOpen.current = open;
  }, [open]);

  const entriesRef = useRef(entries);
  useEffect(() => {
    entriesRef.current = entries;
  });
  useEffect(
    () => () =>
      entriesRef.current
        .flatMap((entry) => entry.files)
        .forEach((file) => revokeDocumentPreview(file)),
    [],
  );

  useEffect(() => {
    if (documentTypesError) {
      const { title, message } = getFormattedError(documentTypesError);
      addNotification({ title, message, type: 'error' });
    }
  }, [documentTypesError, addNotification]);

  useEffect(() => {
    if (visitsError) {
      const { title, message } = getFormattedError(visitsError);
      addNotification({ title, message, type: 'error' });
    }
  }, [visitsError, addNotification]);

  const isDirty = hasUserInput(visitType, startDate, endDate, entries);
  // Once the visit exists, the fields are fixed so a document retry targets the same visit.
  const isLocked = !!createdVisit || isSaving;
  const hasDocuments = documentsWithFiles(entries).length > 0;
  // Without the visit list, the overlap guard would pass everything, so block submission instead.
  // (A retry after the visit exists skips the overlap check, so it is unaffected.)
  const overlapCheckUnavailable = !!visitsError && !createdVisit;

  const requestClose = () => {
    if (isSaving) {
      return;
    }
    if (isDirty) {
      setIsDiscardOpen(true);
      return;
    }
    onClose();
  };

  const discardAndClose = () => {
    entries
      .flatMap((entry) => entry.files)
      .forEach((file) => revokeDocumentPreview(file));
    setEntries([]);
    setIsDiscardOpen(false);
    onClose();
  };

  const applySaveResult = (
    documents: DocumentEntry[],
    { savedIds, uploadedUrls }: VisitDocumentSaveResult,
  ) => {
    const saved = new Set(savedIds);
    documents
      .filter((document) => saved.has(document.id))
      .flatMap((document) => document.files)
      .forEach((file) => revokeDocumentPreview(file));
    setEntries((previous) =>
      previous
        .filter((entry) => !saved.has(entry.id))
        .map((entry) => ({
          ...entry,
          files: entry.files.map((file) =>
            uploadedUrls[file.id]
              ? { ...file, uploadedUrl: uploadedUrls[file.id] }
              : file,
          ),
        })),
    );
  };

  const validate = (): FormErrors | null => {
    if (!visitType || !startDate) {
      return {
        ...(visitType ? {} : { visitType: t('ADD_VISIT_VISIT_TYPE_REQUIRED') }),
        ...(startDate ? {} : { startDate: t('ADD_VISIT_START_DATE_REQUIRED') }),
      };
    }

    const nextErrors: FormErrors = {};
    if (isFutureDay(startDate)) {
      nextErrors.startDate = t('ADD_VISIT_DATE_FUTURE');
    }
    if (endDate && isFutureDay(endDate)) {
      nextErrors.endDate = t('ADD_VISIT_DATE_FUTURE');
    }
    if (
      !nextErrors.startDate &&
      !nextErrors.endDate &&
      isEndBeforeStart(startDate, endDate ?? undefined)
    ) {
      nextErrors.endDate = t('ADD_VISIT_DATE_SEQUENCE');
    }

    // On a retry the visit already exists; checking again would flag it against itself.
    const overlapping = createdVisit
      ? undefined
      : findOverlappingVisit(visits ?? [], startDate, endDate ?? undefined);
    if (overlapping?.period?.start) {
      const start = formatDateTime(overlapping.period.start, t).formattedResult;
      nextErrors.overlap = overlapping.period.end
        ? t('ADD_VISIT_OVERLAP', {
            start,
            end: formatDateTime(overlapping.period.end, t).formattedResult,
          })
        : t('ADD_VISIT_OVERLAP_OPEN', { start });
    }

    return Object.keys(nextErrors).length > 0 ? nextErrors : null;
  };

  const handleDone = async () => {
    if (
      isSaving ||
      areVisitsLoading ||
      overlapCheckUnavailable ||
      !visitType ||
      !startDate ||
      !hasDocuments
    ) {
      // Required-field errors still need to surface.
      const validation = !visitType || !startDate ? validate() : null;
      if (validation) {
        setErrors(validation);
      }
      return;
    }

    const validation = validate();
    if (validation) {
      setErrors(validation);
      return;
    }
    setErrors({});

    setIsSaving(true);
    try {
      let visit = createdVisit;
      if (!visit) {
        const period = toVisitPeriod(startDate, endDate ?? undefined);
        try {
          const created = await createVisitForPatient(patientUuid, visitType, {
            startDatetime: period.start,
            stopDatetime: period.end,
          });
          visit = { uuid: created.uuid, period };
          setCreatedVisit(visit);
          await queryClient.invalidateQueries({
            queryKey: ['patientEncounters', patientUuid],
          });
        } catch (error) {
          const { message } = getFormattedError(error);
          addNotification({
            title: t('ADD_VISIT_CREATE_FAILED_TITLE'),
            message,
            type: 'error',
            timeout: 5000,
          });
          return;
        }
      }

      const documents = documentsWithFiles(entries);
      if (documents.length === 0) {
        addNotification({
          title: t('ADD_VISIT_SUCCESS_TITLE'),
          message: t('ADD_VISIT_SUCCESS_MESSAGE'),
          type: 'success',
          timeout: 5000,
        });
        await queryClient.invalidateQueries({
          queryKey: ['patientEncounters', patientUuid],
        });
        onSaved();
        return;
      }

      const result = await saveVisitDocuments({
        patientUuid,
        encounterTypeName: documentEncounterType.name,
        target: {
          createEncounterInVisit: {
            visitUuid: visit.uuid,
            encounterTypeUuid: documentEncounterType.uuid,
            encounterTypeDisplay: documentEncounterType.name,
            visitPeriod: visit.period,
          },
        },
        documents: documents.map(toDocumentSaveInput),
        defaultDocumentType,
        authorPractitionerUuid: practitioner?.uuid,
      });
      applySaveResult(documents, result);

      if (result.failures.length > 0) {
        addNotification({
          title: t('ADD_VISIT_CREATED_DOCS_FAILED_TITLE'),
          message: t('ADD_VISIT_CREATED_DOCS_FAILED_MESSAGE', {
            count: result.failures.length,
          }),
          type: 'warning',
          timeout: 5000,
        });
        return;
      }

      addNotification({
        title: t('ADD_VISIT_SUCCESS_TITLE'),
        message: t('ADD_VISIT_SUCCESS_WITH_DOCUMENTS_MESSAGE', {
          count: documents.length,
        }),
        type: 'success',
        timeout: 5000,
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['patientEncounters', patientUuid],
        }),
        queryClient.invalidateQueries({
          queryKey: ['patientDocuments', patientUuid],
        }),
      ]);
      onSaved();
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartDateChange = (dates: Date[]) => {
    setStartDate(dates[0] ?? null);
    setErrors((previous) => ({
      ...previous,
      startDate: undefined,
      endDate: undefined,
      overlap: undefined,
    }));
  };

  const handleEndDateChange = (dates: Date[]) => {
    setEndDate(dates[0] ?? null);
    setErrors((previous) => ({
      ...previous,
      endDate: undefined,
      overlap: undefined,
    }));
  };

  return (
    <>
      <Modal
        open={open}
        className={styles.panel}
        modalHeading={t('ADD_VISIT_TITLE')}
        primaryButtonText={
          isSaving ? t('ADD_VISIT_SAVING') : t('ADD_VISIT_DONE')
        }
        secondaryButtonText={t('ADD_VISIT_CANCEL')}
        primaryButtonDisabled={
          isSaving ||
          areVisitsLoading ||
          overlapCheckUnavailable ||
          !hasDocuments
        }
        onRequestSubmit={handleDone}
        onSecondarySubmit={requestClose}
        onRequestClose={requestClose}
        preventCloseOnClickOutside
        hasScrollingContent
      >
        <div className={styles.fields}>
          <Dropdown<VisitTypeOption>
            id="add-visit-visit-type"
            testId="add-visit-visit-type"
            titleText={
              <>
                {t('ADD_VISIT_VISIT_TYPE_LABEL')}
                <span className={styles.required} aria-hidden="true">
                  {' '}
                  *
                </span>
              </>
            }
            label={t('ADD_VISIT_VISIT_TYPE_PLACEHOLDER')}
            items={visitTypeOptions}
            selectedItem={selectedVisitTypeOption ?? undefined}
            itemToString={(item) => item?.label ?? ''}
            onChange={({ selectedItem }) => {
              setVisitType(
                selectedItem
                  ? { uuid: selectedItem.id, name: selectedItem.label }
                  : null,
              );
              setErrors((previous) => ({
                ...previous,
                visitType: undefined,
                overlap: undefined,
              }));
            }}
            disabled={isLocked}
            invalid={!!errors.visitType}
            invalidText={errors.visitType}
            autoAlign
          />
          <DatePicker
            datePickerType="single"
            maxDate={new Date()}
            value={startDate ?? ''}
            onChange={handleStartDateChange}
          >
            <DatePickerInput
              id="add-visit-start-date"
              data-testid="add-visit-start-date"
              labelText={
                <>
                  {t('ADD_VISIT_START_DATE_LABEL')}
                  <span className={styles.required} aria-hidden="true">
                    {' '}
                    *
                  </span>
                </>
              }
              placeholder="dd/mm/yyyy"
              disabled={isLocked}
              invalid={!!errors.startDate}
              invalidText={errors.startDate}
            />
          </DatePicker>
          <DatePicker
            datePickerType="single"
            maxDate={new Date()}
            value={endDate ?? ''}
            onChange={handleEndDateChange}
          >
            <DatePickerInput
              id="add-visit-end-date"
              data-testid="add-visit-end-date"
              labelText={t('ADD_VISIT_END_DATE_LABEL')}
              placeholder="dd/mm/yyyy"
              disabled={isLocked}
              invalid={!!errors.endDate}
              invalidText={errors.endDate}
            />
          </DatePicker>
        </div>

        {errors.overlap && (
          <p role="alert" className={styles.overlapError}>
            {errors.overlap}
          </p>
        )}

        <div className={styles.upload}>
          <DocumentUpload
            documents={entries}
            onDocumentsChange={(next) => {
              setEntries(next);
              setErrors((previous) => ({ ...previous, overlap: undefined }));
            }}
            config={documentUploadConfig}
            isSaving={isSaving}
            defaultOption={defaultOption}
          />
        </div>
      </Modal>

      <ConfirmationModal
        open={isDiscardOpen}
        danger
        testId="add-visit-discard-modal"
        heading={t('ADD_VISIT_DISCARD_TITLE')}
        body={
          createdVisit
            ? t('ADD_VISIT_DISCARD_BODY_CREATED')
            : t('ADD_VISIT_DISCARD_BODY')
        }
        confirmLabel={t('ADD_VISIT_DISCARD_CONFIRM')}
        cancelLabel={t('ADD_VISIT_DISCARD_CANCEL')}
        onConfirm={discardAndClose}
        onCancel={() => setIsDiscardOpen(false)}
      />
    </>
  );
};
