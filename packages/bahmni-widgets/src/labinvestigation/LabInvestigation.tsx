import {
  Accordion,
  AccordionItem,
  CodeSnippetSkeleton,
  DataTable,
  Link,
  Modal,
  StatusTag,
  Tag,
  TooltipIcon,
} from '@bahmni/design-system';
import {
  shouldEnableEncounterFilter,
  useTranslation,
  getCategoryUuidFromOrderTypes,
  getFormattedError,
  getLabInvestigationsBundle,
  getDiagnosticReports,
  useSubscribeConsultationSaved,
  formatDateTime,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import type { DiagnosticReport } from 'fhir/r4';
import React, { useCallback, useMemo, useEffect, useState } from 'react';

import {
  ServiceRequestStatus,
  STATUS_TRANSLATION_MAP,
} from '../genericServiceRequest/models';
import { getStatusDotClassName } from '../genericServiceRequest/utils';
import { useCancellationDetails } from '../hooks/useCancellationDetails';
import { usePatientUUID } from '../hooks/usePatientUUID';
import { useNotification } from '../notification';
import { Actions, useOrderActions } from '../orderActions';
import { WidgetProps } from '../registry/model';
import {
  extractDiagnosticReportsFromBundle,
  getOrderTooltipData,
  hasCancellationDetails,
  updateInvestigationsWithReportInfo,
} from '../utils/Investigations';
import AttachmentViewer from './AttachmentViewer';
import LabTestResults from './LabTestResults';
import {
  FormattedLabInvestigations,
  LabInvestigationPriority,
  LabInvestigationsByDate,
} from './models';
import styles from './styles/LabInvestigation.module.scss';
import {
  formatLabInvestigations,
  getLabInvestigationServiceRequests,
  groupLabInvestigationsByDate,
  sortLabInvestigationsByPriority,
} from './utils';

const fetchLabInvestigations = async (
  patientUUID: string,
  category: string,
  t: (key: string) => string,
  encounterUuids?: string[],
  numberOfVisits?: number,
): Promise<FormattedLabInvestigations[]> => {
  const bundle = await getLabInvestigationsBundle(
    patientUUID,
    category,
    encounterUuids,
    numberOfVisits,
  );

  const { orders, cancellationDetailsByOrderId } =
    getLabInvestigationServiceRequests(bundle);
  return formatLabInvestigations(orders, t, cancellationDetailsByOrderId);
};

const LabInvestigation: React.FC<WidgetProps> = ({
  config,
  encounterUuids,
  episodeOfCareUuids,
}) => {
  const { t } = useTranslation();
  const patientUUID = usePatientUUID();
  const { addNotification } = useNotification();
  const categoryName = config?.orderType as string;
  const numberOfVisits = config?.numberOfVisits as number;
  const { permittedActions, hasActions } = useOrderActions(config);
  const [attachmentsTest, setAttachmentsTest] =
    useState<FormattedLabInvestigations>();
  const [openAccordionIndices, setOpenAccordionIndices] = useState<Set<number>>(
    new Set([0]),
  );
  const [currentOpenedAccordionIndex, setCurrentOpenedAccordionIndex] =
    useState<number>(0);

  const emptyEncounterFilter = shouldEnableEncounterFilter(
    episodeOfCareUuids,
    encounterUuids,
  );

  const {
    data: categoryUuid,
    isLoading: isLoadingOrderTypes,
    isError: isOrderTypesError,
    error: orderTypesError,
  } = useQuery({
    queryKey: ['categoryUuid', categoryName],
    queryFn: () => getCategoryUuidFromOrderTypes(categoryName),
    enabled: !!categoryName,
  });

  const {
    data: labTestsData,
    isLoading: isLoadingLabInvestigations,
    isError: isLabInvestigationsError,
    error: labInvestigationsError,
    refetch: refetchLabInvestigations,
  } = useQuery<FormattedLabInvestigations[]>({
    queryKey: [
      'labInvestigations',
      categoryUuid,
      patientUUID,
      encounterUuids,
      numberOfVisits,
    ],
    enabled: !!patientUUID && !!categoryUuid && !emptyEncounterFilter,
    queryFn: () =>
      fetchLabInvestigations(
        patientUUID!,
        categoryUuid!,
        t,
        encounterUuids,
        numberOfVisits,
      ),
  });

  useSubscribeConsultationSaved(
    (payload) => {
      if (
        payload.patientUUID === patientUUID &&
        categoryName &&
        payload.updatedResources.serviceRequests?.[categoryName.toLowerCase()]
      ) {
        refetchLabInvestigations();
      }
    },
    [patientUUID, categoryName],
  );

  useEffect(() => {
    if (isOrderTypesError) {
      const { message } = getFormattedError(orderTypesError);
      addNotification({
        title: t('ERROR_DEFAULT_TITLE'),
        message,
        type: 'error',
      });
    }
    if (isLabInvestigationsError) {
      const { message } = getFormattedError(labInvestigationsError);
      addNotification({
        title: t('ERROR_DEFAULT_TITLE'),
        message,
        type: 'error',
      });
    }
  }, [
    isOrderTypesError,
    orderTypesError,
    isLabInvestigationsError,
    labInvestigationsError,
    addNotification,
    t,
  ]);

  const labTests: FormattedLabInvestigations[] = useMemo(
    () => labTestsData ?? [],
    [labTestsData],
  );
  const cancellationDetailsByOrderId = useCancellationDetails(labTests);
  const isLoading = isLoadingOrderTypes || isLoadingLabInvestigations;
  const hasError = isOrderTypesError || isLabInvestigationsError;

  const sortedLabInvestigations = useMemo<LabInvestigationsByDate[]>(() => {
    const groupedTests = groupLabInvestigationsByDate(labTests);
    return sortLabInvestigationsByPriority(groupedTests);
  }, [labTests]);

  // Fetch diagnostic reports only for the most recently opened accordion
  const currentAccordionGroup =
    sortedLabInvestigations[currentOpenedAccordionIndex];
  const testIds = currentAccordionGroup?.tests.map((test) => test.id) ?? [];

  const { data: diagnosticReportsBundle } = useQuery({
    queryKey: [
      'diagnosticReports',
      patientUUID,
      currentOpenedAccordionIndex,
      testIds,
    ],
    queryFn: () => getDiagnosticReports(patientUUID!, testIds),
    enabled:
      !!patientUUID &&
      openAccordionIndices.has(currentOpenedAccordionIndex) &&
      testIds.length > 0,
  });

  const diagnosticReports = useMemo<DiagnosticReport[]>(() => {
    if (!diagnosticReportsBundle) return [];
    return extractDiagnosticReportsFromBundle(diagnosticReportsBundle);
  }, [diagnosticReportsBundle]);

  const updatedLabInvestigations = useMemo<LabInvestigationsByDate[]>(() => {
    return sortedLabInvestigations.map((group) => ({
      ...group,
      tests: updateInvestigationsWithReportInfo(group.tests, diagnosticReports),
    }));
  }, [sortedLabInvestigations, diagnosticReports]);

  const headers = useMemo(
    () => [
      { key: 'testName', header: t('SERVICE_REQUEST_TEST_NAME') },
      { key: 'results', header: t('LAB_TEST_RESULT') },
      { key: 'orderedBy', header: t('SERVICE_REQUEST_ORDERED_BY') },
      { key: 'orderedOn', header: t('SERVICE_REQUEST_ORDERED_ON') },
      { key: 'status', header: t('SERVICE_REQUEST_ORDERED_STATUS') },
      ...(hasActions ? [{ key: 'actions', header: t('ACTIONS') }] : []),
    ],
    [t, hasActions],
  );

  const renderOrderTooltip = useCallback(
    (test: FormattedLabInvestigations) => {
      const details = cancellationDetailsByOrderId.get(test.id);
      const cancellationData =
        test.status === ServiceRequestStatus.Revoked &&
        hasCancellationDetails(details)
          ? details
          : undefined;
      const tooltipData = getOrderTooltipData(test.note, cancellationData, t);
      if (!tooltipData) return null;
      const { orderNote, cancelledOnBy, reasonAndNote } = tooltipData;

      return (
        <TooltipIcon
          iconName="fa-file-lines"
          content={
            <span
              className={styles.tooltipContent}
              data-testid={`${test.id}-note-tooltip-content`}
            >
              {orderNote && (
                <span className={styles.cancellationOrderNote}>
                  {orderNote}
                </span>
              )}
              {cancellationData && (
                <>
                  <span>{t('ORDER_CANCELLATION_NOTE')}</span>
                  {reasonAndNote.map(({ id, text }) => (
                    <span key={id}>{text}</span>
                  ))}
                  {cancelledOnBy && (
                    <span className={styles.cancellationFooter}>
                      {cancelledOnBy}
                    </span>
                  )}
                </>
              )}
            </span>
          }
          ariaLabel={t('ORDER_NOTE')}
          testId={`${test.id}-note-tooltip`}
        />
      );
    },
    [cancellationDetailsByOrderId, t],
  );

  const renderCell = useCallback(
    (test: FormattedLabInvestigations, cellId: string) => {
      const isCancelled = test.status === ServiceRequestStatus.Revoked;
      const hasProcessedReport = !!test.reportIds && test.reportIds.length > 0;

      switch (cellId) {
        case 'testName': {
          return (
            <div className={styles.labTestInfo}>
              <span>{test.testName}</span>
              {test.testType === 'Panel' && (
                <span className={styles.testDetails}>
                  {t(`LAB_TEST_${test.testType.toUpperCase()}`)}
                </span>
              )}
              {renderOrderTooltip(test)}
              {test.priority === LabInvestigationPriority.stat && (
                <Tag
                  type="red"
                  data-testid={`lab-test-priority-${test.priority}`}
                >
                  {t(`LAB_TEST_${test.priority.toUpperCase()}`)}
                </Tag>
              )}
            </div>
          );
        }
        case 'results':
          return test.attachments && test.attachments.length > 0 ? (
            <Link
              onClick={() => setAttachmentsTest(test)}
              className={styles.viewAttachmentsLink}
            >
              {t('LAB_TEST_VIEW_ATTACHMENT', {
                count: test.attachments.length,
              })}
            </Link>
          ) : (
            '--'
          );
        case 'orderedBy':
          return test.orderedBy;
        case 'orderedOn':
          return test.orderedDate
            ? formatDateTime(test.orderedDate, t, true).formattedResult
            : '-';
        case 'status':
          return (
            <StatusTag
              label={t(
                STATUS_TRANSLATION_MAP[test.status as ServiceRequestStatus],
              )}
              dotClassName={getStatusDotClassName(test.status, styles)}
              testId={`${test.id}-status`}
            />
          );
        case 'actions':
          return (
            <Actions
              actions={permittedActions.filter(
                (action) =>
                  action.type !== 'cancel' ||
                  (!isCancelled &&
                    test.status !== ServiceRequestStatus.Completed &&
                    !hasProcessedReport),
              )}
              orderId={test.id}
              serviceRequest={test.serviceRequest}
              categoryName={categoryName}
            />
          );
        default:
          return null;
      }
    },
    [t, renderOrderTooltip, permittedActions, categoryName],
  );

  if (hasError) {
    return (
      <div className={styles.labInvestigationTableBodyError}>
        {t('LAB_TEST_ERROR_LOADING')}
      </div>
    );
  }

  if (isLoading) {
    return (
      <CodeSnippetSkeleton
        type="multi"
        className={styles.labSkeleton}
        testId="lab-skeleton"
      />
    );
  }

  if (!isLoading && (labTests.length === 0 || emptyEncounterFilter)) {
    return (
      <div className={styles.labInvestigationTableBodyError}>
        {t('LAB_TEST_UNAVAILABLE')}
      </div>
    );
  }

  return (
    <div id="lab-investigations">
      <Accordion align="start">
        {updatedLabInvestigations.map(
          (group: LabInvestigationsByDate, index) => (
            <AccordionItem
              key={group.date}
              className={styles.accordionItem}
              open={openAccordionIndices.has(index)}
              onHeadingClick={() => {
                setOpenAccordionIndices((prev) => {
                  const newSet = new Set(prev);
                  if (newSet.has(index)) {
                    newSet.delete(index);
                  } else {
                    newSet.add(index);
                    setCurrentOpenedAccordionIndex(index);
                  }
                  return newSet;
                });
              }}
              title={group.date}
            >
              <DataTable
                columns={headers}
                rows={group.tests}
                ariaLabel={t('SERVICE_REQUEST_HEADING')}
                dataTestId={`lab-investigation-table-${group.date}`}
                emptyStateMessage={t('LAB_TEST_UNAVAILABLE')}
                renderCell={renderCell}
                shouldRowBeExpandable={(test) =>
                  test.status !== ServiceRequestStatus.Revoked ||
                  !!test.reportIds?.length
                }
                renderExpandedContent={(test) => (
                  <tr>
                    <td className={styles.expandableContentSpacer} />
                    <td
                      colSpan={headers.length}
                      className={styles.expandedContent}
                    >
                      <LabTestResults test={test} />
                    </td>
                  </tr>
                )}
                className={styles.labInvestigationTable}
              />
            </AccordionItem>
          ),
        )}
      </Accordion>
      {attachmentsTest?.attachments && (
        <Modal
          open
          onRequestClose={() => setAttachmentsTest(undefined)}
          passiveModal
          modalHeading={t('LAB_TEST_VIEW_ATTACHMENT', {
            count: attachmentsTest.attachments.length,
          })}
          testId="attachments-modal"
          size="lg"
          id="modalIdForActionAreaLayout"
          portalId={'main-display-area'}
        >
          <Modal.Body>
            <div className={styles.attachmentsContainer}>
              {attachmentsTest.attachments.map((attachment, index) => (
                <AttachmentViewer
                  key={attachment.id || index}
                  attachment={attachment}
                  index={index + 1}
                  totalCount={attachmentsTest.attachments!.length}
                />
              ))}
            </div>
          </Modal.Body>
        </Modal>
      )}
    </div>
  );
};

export default LabInvestigation;
