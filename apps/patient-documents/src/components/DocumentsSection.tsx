import {
  Accordion,
  AccordionItem,
  Button,
  Close,
  IconButton,
  SkeletonPlaceholder,
  Tag,
} from '@bahmni/design-system';
import {
  deleteDocumentReference,
  DocumentSaveTarget,
  DocumentViewModel,
  formatDateTime,
  getDocumentTypes,
  getFormattedError,
} from '@bahmni/services';
import {
  ConfirmationModal,
  DocumentPreview,
  DocumentUpload,
  getDefaultDocumentType,
  revokeDocumentPreview,
  useActivePractitioner,
  useHasPrivilege,
  useNotification,
} from '@bahmni/widgets';
import type { DocumentEntry } from '@bahmni/widgets';
import { Document as DocumentIcon } from '@carbon/icons-react';
import { InlineLoading, TextArea } from '@carbon/react';
import { useQuery } from '@tanstack/react-query';
import type { Encounter } from 'fhir/r4';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BAHMNI_PATIENT_DOCUMENTS_NAMESPACE,
  DELETE_DOCUMENT_REFERENCE_PRIVILEGE,
} from '../constants/app';
import {
  useVisitDocuments,
  VisitDocumentGroup,
} from '../hooks/useVisitDocuments';
import {
  DocumentSaveInput,
  saveVisitDocuments,
  uploadDocumentFiles,
  VisitDocumentSaveResult,
} from '../services/visitDocumentSaveService';
import styles from './styles/DocumentsSection.module.scss';

interface DocumentEncounterType {
  uuid: string;
  name: string;
}

interface DocumentsSectionProps {
  patientUuid: string;
  documentEncounterType: DocumentEncounterType;
  topLevelConcept?: string | null;
  defaultOption?: string | null;
  searchHref?: string;
}

const renderPreview = (document: DocumentViewModel) => (
  <DocumentPreview
    id={document.id}
    title={document.documentType ?? document.documentIdentifier}
    attachments={
      document.attachments.length > 0
        ? [...document.attachments]
        : [{ url: document.documentUrl, contentType: document.contentType }]
    }
  />
);

const saveTargetOf = (
  group: VisitDocumentGroup,
  documentEncounterType: DocumentEncounterType,
): DocumentSaveTarget =>
  group.documentEncounter?.id
    ? {
        encounterUuid: group.documentEncounter.id,
        existingEncounter: group.documentEncounter,
      }
    : {
        createEncounterInVisit: {
          visitUuid: group.visit.id ?? '',
          encounterTypeUuid: documentEncounterType.uuid,
          encounterTypeDisplay: documentEncounterType.name,
          visitPeriod: group.visit.period,
        },
      };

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

const isActiveVisit = (visit: Encounter) => !visit.period?.end;

const filledEntries = (entries: DocumentEntry[] = []) =>
  entries.filter((entry) => entry.files.length > 0);

interface VisitTitleProps {
  visitLabel: string;
  active: { isActive: boolean; label: string };
  documentsIndicator: { visible: boolean; label: string; iconId: string };
}

// Rendered inside Carbon's accordion heading <button>, so the icon must stay a non-interactive
// span: a focusable/toggletip control here would nest inside that button, which is invalid HTML
// and breaks both the heading's click-to-toggle behaviour and the nested control itself.
const renderVisitTitle = ({
  visitLabel,
  active,
  documentsIndicator,
}: VisitTitleProps) => (
  <span className={styles.visitTitle}>
    <span>{visitLabel}</span>
    {(documentsIndicator.visible || active.isActive) && (
      <span className={styles.visitIndicators}>
        {documentsIndicator.visible && (
          <span
            className={styles.documentsIcon}
            title={documentsIndicator.label}
          >
            <DocumentIcon
              id={documentsIndicator.iconId}
              size={20}
              aria-label={documentsIndicator.label}
            />
          </span>
        )}
        {active.isActive && (
          <Tag type="green" size="sm">
            {active.label}
          </Tag>
        )}
      </span>
    )}
  </span>
);

export const DocumentsSection: React.FC<DocumentsSectionProps> = ({
  patientUuid,
  documentEncounterType,
  topLevelConcept,
  defaultOption,
  searchHref,
}) => {
  const { t } = useTranslation(BAHMNI_PATIENT_DOCUMENTS_NAMESPACE);
  const { addNotification } = useNotification();
  const { visitGroups, isLoading, error, refetch } = useVisitDocuments(
    patientUuid,
    [documentEncounterType.uuid],
  );
  // Unique per mounted instance so the icon's id can't collide if this section is ever rendered
  // more than once on the same page.
  const instanceId = useId();
  const hasDocumentsLabel = t('DOCUMENTS_VISIT_HAS_DOCUMENTS');
  const activeLabel = t('DOCUMENTS_VISIT_ACTIVE');

  const { practitioner } = useActivePractitioner();
  const [pendingByVisit, setPendingByVisit] = useState<
    Record<string, DocumentEntry[]>
  >({});
  const [isSaving, setIsSaving] = useState(false);
  const [isLeaveConfirmationOpen, setIsLeaveConfirmationOpen] = useState(false);
  const isLeavingIntentionally = useRef(false);
  const canDeleteDocument = useHasPrivilege(
    DELETE_DOCUMENT_REFERENCE_PRIVILEGE,
  );
  const [documentToDelete, setDocumentToDelete] =
    useState<DocumentViewModel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  // Carbon keeps the onRequestClose it had when the modal opened for its Esc listener, so the
  // in-flight check has to read a ref; state would still be false there.
  const isDeletingRef = useRef(false);
  const deleteTriggerRef = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const deleteSucceededRef = useRef(false);

  useEffect(() => {
    const trigger = deleteTriggerRef.current;
    // No trigger means no delete dialog has been opened yet (e.g. initial mount): don't move focus.
    if (documentToDelete || !trigger) {
      return;
    }
    // A deleted row's button is on its way out (the refetch can resolve before it is removed),
    // so fall back to the heading rather than leaving focus on <body>.
    const target =
      !deleteSucceededRef.current && trigger.isConnected
        ? trigger
        : headingRef.current;
    deleteTriggerRef.current = null;
    deleteSucceededRef.current = false;
    target?.focus();
  }, [documentToDelete]);

  const visitKeys = visitGroups.map(
    (group, index) => group.visit.id ?? `visit-${index}`,
  );
  const visitsWithPendingDocument = visitKeys.filter(
    (visitKey) => filledEntries(pendingByVisit[visitKey]).length > 0,
  );
  const hasUnsavedDocuments = visitsWithPendingDocument.length > 0;

  const pendingByVisitRef = useRef(pendingByVisit);
  useEffect(() => {
    pendingByVisitRef.current = pendingByVisit;
  });
  useEffect(
    () => () =>
      Object.values(pendingByVisitRef.current)
        .flat()
        .flatMap((entry) => entry.files)
        .forEach((file) => revokeDocumentPreview(file)),
    [],
  );

  useEffect(() => {
    if (!hasUnsavedDocuments) {
      return;
    }
    const confirmUnload = (event: BeforeUnloadEvent) => {
      if (isLeavingIntentionally.current) {
        return;
      }
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', confirmUnload);
    return () => window.removeEventListener('beforeunload', confirmUnload);
  }, [hasUnsavedDocuments]);

  const handleBackToSearch = (event: React.MouseEvent) => {
    if (!hasUnsavedDocuments) {
      return;
    }
    event.preventDefault();
    setIsLeaveConfirmationOpen(true);
  };

  const leaveToSearch = () => {
    setIsLeaveConfirmationOpen(false);
    if (searchHref) {
      isLeavingIntentionally.current = true;
      window.location.href = searchHref;
    }
  };

  const setVisitDocuments = (visitKey: string, entries: DocumentEntry[]) =>
    setPendingByVisit((previous) => ({ ...previous, [visitKey]: entries }));

  const applySaveResult = (
    visitKey: string,
    entries: DocumentEntry[],
    { savedIds, uploadedUrls }: VisitDocumentSaveResult,
  ) => {
    const saved = new Set(savedIds);
    entries
      .filter((entry) => saved.has(entry.id))
      .flatMap((entry) => entry.files)
      .forEach((file) => revokeDocumentPreview(file));
    setPendingByVisit((previous) => ({
      ...previous,
      [visitKey]: (previous[visitKey] ?? [])
        .filter((entry) => !saved.has(entry.id))
        .map((entry) => ({
          ...entry,
          files: entry.files.map((file) =>
            uploadedUrls[file.id]
              ? { ...file, uploadedUrl: uploadedUrls[file.id] }
              : file,
          ),
        })),
    }));
  };

  const notifySaveOutcome = (results: VisitDocumentSaveResult[]) => {
    const savedCount = results.reduce(
      (total, result) => total + result.savedIds.length,
      0,
    );
    const failures = results.flatMap((result) => result.failures);
    if (savedCount === 0 && failures.length === 0) {
      return;
    }

    if (failures.length === 0) {
      addNotification({
        title: t('DOCUMENT_UPLOAD_SAVE_SUCCESS_TITLE'),
        message:
          savedCount === 1
            ? t('DOCUMENT_UPLOAD_SAVE_SUCCESS_MESSAGE')
            : t('DOCUMENT_UPLOAD_SAVE_SUCCESS_MESSAGE_MULTIPLE', {
                count: savedCount,
              }),
        type: 'success',
        timeout: 5000,
      });
      return;
    }

    if (savedCount > 0) {
      addNotification({
        title: t('DOCUMENT_UPLOAD_SAVE_PARTIAL_TITLE'),
        message: t('DOCUMENT_UPLOAD_SAVE_PARTIAL_MESSAGE', {
          saved: savedCount,
          total: savedCount + failures.length,
          failed: failures.length,
        }),
        type: 'warning',
        timeout: 5000,
      });
      return;
    }

    addNotification({
      title: t('DOCUMENT_UPLOAD_SAVE_FAILED_TITLE'),
      message:
        failures.length === 1
          ? t('DOCUMENT_UPLOAD_SAVE_FAILED_MESSAGE')
          : t('DOCUMENT_UPLOAD_SAVE_FAILED_MESSAGE_MULTIPLE', {
              count: failures.length,
            }),
      type: 'error',
      timeout: 5000,
    });
  };

  const handleConfirmDelete = async () => {
    if (!documentToDelete) {
      return;
    }
    isDeletingRef.current = true;
    setIsDeleting(true);
    let deleted = false;
    try {
      await deleteDocumentReference(documentToDelete.id);
      deleted = true;
      deleteSucceededRef.current = true;
      await refetch();
    } catch (deleteError) {
      const { title, message } = getFormattedError(deleteError);
      addNotification({ title, message, type: 'error' });
    } finally {
      isDeletingRef.current = false;
      setIsDeleting(false);
      setDocumentToDelete(null);
    }
    // Only once the modal is closing, so the toast never overlaps the "Deleting…" state.
    if (deleted) {
      addNotification({
        title: t('DOCUMENT_DELETE_SUCCESS_TITLE'),
        message: t('DOCUMENT_DELETE_SUCCESS_MESSAGE'),
        type: 'success',
        timeout: 5000,
      });
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const { uploadedUrls, failures } = await uploadDocumentFiles({
        patientUuid,
        encounterTypeName: documentEncounterType.name,
        documents: visitsWithPendingDocument.flatMap((visitKey) =>
          filledEntries(pendingByVisit[visitKey]).map(toDocumentSaveInput),
        ),
      });
      visitsWithPendingDocument.forEach((visitKey) =>
        applySaveResult(visitKey, filledEntries(pendingByVisit[visitKey]), {
          savedIds: [],
          uploadedUrls,
          failures: [],
        }),
      );
      if (failures.length > 0) {
        notifySaveOutcome([{ savedIds: [], uploadedUrls, failures }]);
        return;
      }

      const withUploadedUrls = (document: DocumentSaveInput) => ({
        ...document,
        files: document.files.map((file) => ({
          ...file,
          uploadedUrl: uploadedUrls[file.id],
        })),
      });
      const results = await Promise.all(
        visitsWithPendingDocument.map(async (visitKey) => {
          const group = visitGroups[visitKeys.indexOf(visitKey)];
          const entries = filledEntries(pendingByVisit[visitKey]);
          const result = await saveVisitDocuments({
            patientUuid,
            encounterTypeName: documentEncounterType.name,
            target: saveTargetOf(group, documentEncounterType),
            documents: entries.map(toDocumentSaveInput).map(withUploadedUrls),
            defaultDocumentType,
            authorPractitionerUuid: practitioner?.uuid,
          });
          applySaveResult(visitKey, entries, result);
          return result;
        }),
      );
      notifySaveOutcome(results);
      await refetch();
    } finally {
      setIsSaving(false);
    }
  };

  const { data: documentTypes, error: documentTypesError } = useQuery({
    queryKey: ['documentTypes', topLevelConcept],
    queryFn: () => getDocumentTypes(topLevelConcept!),
    enabled: !!topLevelConcept,
  });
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

  useEffect(() => {
    if (documentTypesError) {
      const { title, message } = getFormattedError(documentTypesError);
      addNotification({ title, message, type: 'error' });
    }
  }, [documentTypesError, addNotification]);

  if (isLoading) {
    return (
      <SkeletonPlaceholder
        className={styles.skeleton}
        testId="document-section-skeleton"
      />
    );
  }

  if (error) {
    return (
      <section className={styles.documents} aria-label={t('DOCUMENTS_TITLE')}>
        <h2 className={styles.heading}>{t('DOCUMENTS_TITLE')}</h2>
        <p className={styles.loadError}>{getFormattedError(error).message}</p>
      </section>
    );
  }

  if (visitGroups.length === 0) {
    return null;
  }

  return (
    <section className={styles.documents} aria-label={t('DOCUMENTS_TITLE')}>
      <h2 ref={headingRef} tabIndex={-1} className={styles.heading}>
        {t('DOCUMENTS_TITLE')}
      </h2>
      <Accordion align="start">
        {visitGroups.map((group, index) => {
          const period = group.visit.period;
          const startDate = period?.start
            ? formatDateTime(period.start, t).formattedResult
            : '';
          const endDate = period?.end
            ? formatDateTime(period.end, t).formattedResult
            : '';
          let visitLabel = t('DOCUMENTS_VISIT');
          if (startDate && endDate) {
            visitLabel =
              startDate === endDate
                ? t('DOCUMENTS_VISIT_ON', { date: startDate })
                : t('DOCUMENTS_VISIT_FROM_TO', {
                    start: startDate,
                    end: endDate,
                  });
          } else if (startDate) {
            visitLabel = t('DOCUMENTS_VISIT_ON', { date: startDate });
          }
          const visitKey = visitKeys[index];
          const isActive = isActiveVisit(group.visit);
          const hasDocuments = group.documents.length > 0;

          return (
            <AccordionItem
              key={visitKey}
              title={renderVisitTitle({
                visitLabel,
                active: { isActive, label: activeLabel },
                documentsIndicator: {
                  visible: hasDocuments,
                  label: hasDocumentsLabel,
                  iconId: `${instanceId}-visit-has-documents-${visitKey}`,
                },
              })}
              open={isActive}
            >
              {hasDocuments && (
                <div className={styles.table}>
                  <div className={styles.headerRow}>
                    <span className={styles.fileCol}>
                      {t('DOCUMENTS_COL_FILE')}
                    </span>
                    <span className={styles.typeCol}>
                      {t('DOCUMENTS_COL_TYPE')}
                    </span>
                    <span className={styles.actionsCol}>
                      {t('DOCUMENTS_COL_ACTIONS')}
                    </span>
                  </div>
                  {group.documents.map((document) => (
                    <div key={document.id} className={styles.docItem}>
                      <div className={styles.docRow}>
                        <div className={styles.fileCell}>
                          {renderPreview(document)}
                        </div>
                        <div className={styles.typeCell}>
                          {document.documentType}
                        </div>
                        <div className={styles.actionsCell}>
                          {canDeleteDocument && (
                            <IconButton
                              kind="ghost"
                              size="md"
                              label={t('DOCUMENT_DELETE_ACTION')}
                              disabled={isDeleting}
                              testId={`delete-document-${document.id}`}
                              onClick={(event) => {
                                deleteTriggerRef.current = event.currentTarget;
                                setDocumentToDelete(document);
                              }}
                            >
                              <Close />
                            </IconButton>
                          )}
                        </div>
                      </div>
                      {document.description && (
                        <TextArea
                          id={`note-${document.id}`}
                          className={styles.note}
                          labelText=""
                          aria-label={t('DOCUMENT_UPLOAD_ADD_NOTE')}
                          rows={2}
                          readOnly
                          value={document.description}
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
              <DocumentUpload
                documents={pendingByVisit[visitKey] ?? []}
                onDocumentsChange={(entries) =>
                  setVisitDocuments(visitKey, entries)
                }
                config={documentUploadConfig}
                isSaving={isSaving}
                defaultOption={defaultOption}
              />
            </AccordionItem>
          );
        })}
      </Accordion>
      <div className={styles.footer}>
        <Button
          kind="tertiary"
          href={searchHref}
          onClick={handleBackToSearch}
          testId="back-to-search"
        >
          {t('PATIENT_DOCUMENTS_BACK_TO_SEARCH')}
        </Button>
        {isSaving ? (
          <InlineLoading
            data-testid="save-documents-loading"
            description={t('DOCUMENT_UPLOAD_SAVING')}
          />
        ) : (
          <Button
            onClick={handleSave}
            disabled={!hasUnsavedDocuments}
            testId="save-documents"
          >
            {t('DOCUMENT_UPLOAD_SAVE')}
          </Button>
        )}
      </div>
      <ConfirmationModal
        open={!!documentToDelete}
        danger
        testId="delete-document-modal"
        heading={t('DOCUMENT_DELETE_CONFIRM_TITLE')}
        body={t('DOCUMENT_DELETE_CONFIRM_BODY')}
        confirmLabel={
          isDeleting
            ? t('DOCUMENT_DELETE_DELETING')
            : t('DOCUMENT_DELETE_CONFIRM')
        }
        cancelLabel={t('DOCUMENT_DELETE_CANCEL')}
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeletingRef.current) {
            setDocumentToDelete(null);
          }
        }}
      />
      <ConfirmationModal
        open={isLeaveConfirmationOpen}
        danger
        testId="unsaved-documents-modal"
        heading={t('PATIENT_DOCUMENTS_UNSAVED_MODAL_TITLE')}
        body={t('PATIENT_DOCUMENTS_UNSAVED_MODAL_BODY')}
        confirmLabel={t('PATIENT_DOCUMENTS_UNSAVED_MODAL_LEAVE')}
        cancelLabel={t('PATIENT_DOCUMENTS_UNSAVED_MODAL_STAY')}
        onConfirm={leaveToSearch}
        onCancel={() => setIsLeaveConfirmationOpen(false)}
      />
    </section>
  );
};
