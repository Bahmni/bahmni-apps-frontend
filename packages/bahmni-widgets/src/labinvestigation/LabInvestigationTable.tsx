import {
  Accordion,
  AccordionItem,
  CodeSnippetSkeleton,
  DataTable,
  Link,
  Modal,
  StatusTag,
  Tag,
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
import type { DiagnosticReport, ServiceRequest } from 'fhir/r4';
import React, {
  useCallback,
  useContext,
  useMemo,
  useEffect,
  useState,
} from 'react';

import {
  Actions,
  OrderActionType,
  type OrderAction,
} from '../components/orderActions';
import { OrderNoteTooltip } from '../components/orderNoteTooltip';
import {
  ServiceRequestStatus,
  STATUS_TRANSLATION_MAP,
} from '../genericServiceRequest/models';
import { getStatusDotClassName } from '../genericServiceRequest/utils';
import { useCancellationDetails } from '../hooks/useCancellationDetails';
import { usePatientUUID } from '../hooks/usePatientUUID';
import { useNotification } from '../notification';
import { WidgetProps } from '../registry/model';
import { UserPrivilegeContext } from '../userPrivileges/UserPrivilegeContext';
import { filterByRequiredPrivilege } from '../userPrivileges/utils';
import {
  extractDiagnosticReportsFromBundle,
  indexServiceRequestsById,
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

const getAvailableActions = (
  actions: OrderAction[],
  test: FormattedLabInvestigations,
): OrderAction[] =>
  actions.filter(
    (action) =>
      action.type !== OrderActionType.CANCEL ||
      (test.status !== ServiceRequestStatus.Revoked &&
        test.status !== ServiceRequestStatus.Completed &&
        !test.reportIds?.length),
  );

const fetchLabInvestigations = async (
  patientUUID: string,
  category: string,
  t: (key: string) => string,
  encounterUuids?: string[],
  numberOfVisits?: number,
): Promise<{
  labTests: FormattedLabInvestigations[];
  serviceRequestsById: Map<string, ServiceRequest>;
}> => {
  const bundle = await getLabInvestigationsBundle(
    patientUUID,
    category,
    encounterUuids,
    numberOfVisits,
  );

  const { orders, cancellationDetailsByOrderId } =
    getLabInvestigationServiceRequests(bundle);
  return {
    labTests: formatLabInvestigations(orders, t, cancellationDetailsByOrderId),
    serviceRequestsById: indexServiceRequestsById(orders),
  };
};

const LabInvestigationTable: React.FC<WidgetProps> = ({
  config,
  encounterUuids,
  episodeOfCareUuids,
}) => {
  const { t } = useTranslation();
  const patientUUID = usePatientUUID();
  const { addNotification } = useNotification();
  const categoryName = config?.orderType as string;
  const numberOfVisits = config?.numberOfVisits as number;
  const userPrivileges =
    useContext(UserPrivilegeContext)?.userPrivileges ?? null;
  const permittedActions = useMemo(
    () =>
      filterByRequiredPrivilege(
        config?.actions as OrderAction[] | undefined,
        userPrivileges,
      ),
    [config?.actions, userPrivileges],
  );
  const hasActions = permittedActions.length > 0;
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
  } = useQuery({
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
    () => labTestsData?.labTests ?? [],
    [labTestsData],
  );
  const serviceRequestsById = labTestsData?.serviceRequestsById;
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

  const renderCell = useCallback(
    (test: FormattedLabInvestigations, cellId: string) => {
      const isCancelled = test.status === ServiceRequestStatus.Revoked;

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
              <OrderNoteTooltip
                orderId={test.id}
                note={test.note}
                isCancelled={isCancelled}
                cancellationDetails={cancellationDetailsByOrderId.get(test.id)}
              />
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
              actions={getAvailableActions(permittedActions, test)}
              orderId={test.id}
              serviceRequest={serviceRequestsById?.get(test.id)}
              categoryName={categoryName}
            />
          );
        default:
          return null;
      }
    },
    [
      t,
      cancellationDetailsByOrderId,
      permittedActions,
      categoryName,
      serviceRequestsById,
    ],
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

export default LabInvestigationTable;
