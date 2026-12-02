import {
  Accordion,
  AccordionItem,
  ExpandableDataTable,
  Link,
  Modal,
  OverflowMenu,
  OverflowMenuItem,
  SortableDataTable,
  StatusTag,
  Tag,
  TooltipIcon,
} from '@bahmni/design-system';
import {
  AUDIT_LOG_EVENT_DETAILS,
  AuditEventType,
  dispatchAuditEvent,
  dispatchConsultationStart,
  formatDateTime,
  getCancellationRecord,
  getCategoryUuidFromOrderTypes,
  getDiagnosticReports,
  getFormattedError,
  getPatientRadiologyInvestigationBundleWithImagingStudy,
  groupByDate,
  hasPrivilege,
  shouldEnableEncounterFilter,
  useSubscribeConsultationSaved,
  useTranslation,
} from '@bahmni/services';
import { useQueries, useQuery } from '@tanstack/react-query';
import type { DiagnosticReport, ServiceRequest } from 'fhir/r4';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import {
  ServiceRequestStatus,
  STATUS_TRANSLATION_MAP,
} from '../genericServiceRequest/models';
import { getStatusDotClassName } from '../genericServiceRequest/utils';
import { usePatientUUID } from '../hooks/usePatientUUID';
import { useNotification } from '../notification';
import { RadiologyInvestigationReport } from '../radiologyInvestigationReport';
import { WidgetProps } from '../registry/model';
import { UserPrivilegeContext } from '../userPrivileges/UserPrivilegeContext';
import {
  extractDiagnosticReportsFromBundle,
  updateInvestigationsWithReportInfo,
} from '../utils/Investigations';
import { ExpandedContentForPrimaryOrder } from './ExpandedContentForPrimaryOrder';
import { CancellationDetails, RadiologyInvestigationViewModel } from './models';
import { QualityAssessment } from './QualityAssessment';
import styles from './styles/RadiologyInvestigationTable.module.scss';
import {
  createRadiologyInvestigationViewModels,
  filterRadiologyInvestionsReplacementEntries,
  getAvailableImagingStudies,
  groupInvestigationsByPrimaryOrder,
  sortRadiologyInvestigationsByPriority,
  toCancellationDetails,
} from './utils';

const CANCEL_ORDER_PRIVILEGE = 'app:clinical:cancelOrder';
const CANCEL_ORDER_ENCOUNTER_TYPE = 'Consultation';

export const radiologyInvestigationQueryKeys = (patientUUID: string) =>
  ['radiologyInvestigation', patientUUID] as const;

enum ModalType {
  REPORT = 'report',
  QA = 'qa',
}

const fetchRadiologyInvestigations = async (
  patientUUID: string,
  category: string,
  encounterUuids?: string[],
  numberOfVisits?: number,
): Promise<RadiologyInvestigationViewModel[]> => {
  const response = await getPatientRadiologyInvestigationBundleWithImagingStudy(
    patientUUID!,
    category,
    encounterUuids,
    numberOfVisits,
  );
  return createRadiologyInvestigationViewModels(response);
};

/**
 * Component to display patient radiology investigations grouped by date in accordion format
 * Each accordion item contains an SortableDataTable with radiology investigations for that date
 */
const RadiologyInvestigationTable: React.FC<WidgetProps> = ({
  config,
  encounterUuids,
  episodeOfCareUuids,
}) => {
  const patientUUID = usePatientUUID();
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const categoryName = config?.orderType as string;
  const numberOfVisits = config?.numberOfVisits as number;
  const pacsViewerUrl = config?.pacsViewerUrl as string;
  const groupLinkedOrders = config?.groupLinkedOrders as boolean;
  const showInlineReport = config?.showInlineReport as boolean;
  const userPrivileges = useContext(UserPrivilegeContext)?.userPrivileges;
  const canCancelOrders = hasPrivilege(
    userPrivileges ?? null,
    CANCEL_ORDER_PRIVILEGE,
  );
  const [openAccordionIndices, setOpenAccordionIndices] = useState<Set<number>>(
    new Set([0]),
  );
  const [selectedInvestigation, setSelectedInvestigation] =
    useState<RadiologyInvestigationViewModel | null>(null);
  const [modalType, setModalType] = useState<ModalType | null>(null);
  const [qaRecordedDate, setQaRecordedDate] = useState<string | undefined>();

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

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: radiologyInvestigationQueryKeys(patientUUID!),
    enabled: !!patientUUID && !!categoryUuid && !emptyEncounterFilter,
    queryFn: () =>
      fetchRadiologyInvestigations(
        patientUUID!,
        categoryUuid!,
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
        refetch();
      }
    },
    [patientUUID, categoryName],
  );

  const headers = useMemo(() => {
    const baseHeaders = [
      { key: 'testName', header: t('RADIOLOGY_INVESTIGATION_NAME') },
      { key: 'results', header: t('RADIOLOGY_RESULTS') },
      { key: 'orderedBy', header: t('RADIOLOGY_ORDERED_BY') },
    ];

    if (groupLinkedOrders) {
      baseHeaders.push({ key: 'orderedOn', header: t('RADIOLOGY_ORDERED_ON') });
    }

    baseHeaders.push({
      key: 'status',
      header: t('SERVICE_REQUEST_ORDERED_STATUS'),
    });

    if (canCancelOrders) {
      baseHeaders.push({ key: 'actions', header: t('ACTIONS') });
    }

    return baseHeaders;
  }, [t, groupLinkedOrders, canCancelOrders]);

  const sortable = useMemo(() => {
    const baseSortable = [
      { key: 'testName', sortable: true },
      { key: 'results', sortable: true },
      { key: 'orderedBy', sortable: true },
    ];

    if (groupLinkedOrders) {
      baseSortable.push({ key: 'orderedOn', sortable: true });
    }

    baseSortable.push({ key: 'status', sortable: true });

    if (canCancelOrders) {
      baseSortable.push({ key: 'actions', sortable: false });
    }

    return baseSortable;
  }, [groupLinkedOrders, canCancelOrders]);

  const loading = isLoading || isLoadingOrderTypes;
  const errorMessage =
    isError && error
      ? getFormattedError(error).message
      : isOrderTypesError && orderTypesError
        ? getFormattedError(orderTypesError).message
        : '';
  const hasError = isError || isOrderTypesError;

  useEffect(() => {
    if (hasError)
      addNotification({
        title: t('ERROR_DEFAULT_TITLE'),
        message: errorMessage,
        type: 'error',
      });
  }, [hasError, errorMessage, addNotification, t]);

  const processedInvestigations = useMemo(() => {
    const filteredInvestigations = filterRadiologyInvestionsReplacementEntries(
      data ?? [],
    );

    const investigationsToGroup = groupLinkedOrders
      ? groupInvestigationsByPrimaryOrder(filteredInvestigations)
      : filteredInvestigations;

    const grouped = groupByDate(investigationsToGroup, (investigation) => {
      const result = formatDateTime(investigation.orderedDate, t);
      return result.formattedResult;
    });

    const sortedGroups = grouped.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );

    const groupedData = sortedGroups.map((group) => ({
      date: group.date,
      investigations: group.items,
    }));

    return groupedData.map((investigationsByDate) => ({
      ...investigationsByDate,
      investigations: sortRadiologyInvestigationsByPriority(
        investigationsByDate.investigations,
      ),
    }));
  }, [data, t, groupLinkedOrders]);

  // The reason, note, who and when of a cancelled order live on the record that cancelled it. It is
  // looked up per cancelled order rather than taken from the list, whose encounter filter may leave
  // that record out.
  const cancelledOrderIds = useMemo(
    () =>
      (data ?? [])
        .filter((investigation) => investigation.status === 'revoked')
        .map((investigation) => investigation.id),
    [data],
  );
  const cancellationQueries = useQueries({
    queries: cancelledOrderIds.map((orderId) => ({
      queryKey: ['cancellationRecord', orderId],
      queryFn: () => getCancellationRecord(orderId),
      staleTime: Infinity,
    })),
  });
  const cancellationDetailsByOrderId = useMemo(() => {
    const details = new Map<string, CancellationDetails>();
    cancelledOrderIds.forEach((orderId, index) => {
      const found = toCancellationDetails(cancellationQueries[index]?.data);
      if (found) details.set(orderId, found);
    });
    return details;
  }, [cancelledOrderIds, cancellationQueries]);

  // Fetch reports independent of the other accordion
  const diagnosticReportQueries = useQueries({
    queries: Array.from(openAccordionIndices).map((index) => {
      const accordionGroup = processedInvestigations[index];
      const orderIds =
        accordionGroup?.investigations.map(
          (investigation) => investigation.id,
        ) ?? [];

      return {
        queryKey: ['diagnosticReports', patientUUID, index, orderIds],
        queryFn: () => getDiagnosticReports(patientUUID!, orderIds),
        enabled: !!patientUUID && orderIds.length > 0,
      };
    }),
  });

  const diagnosticReportsBundle = useMemo(() => {
    const allBundles = diagnosticReportQueries
      .map((query) => query.data)
      .filter((data) => data !== undefined);

    if (allBundles.length === 0) return undefined;

    return {
      ...allBundles[0],
      entry: allBundles.flatMap((bundle) => bundle.entry ?? []),
    };
  }, [diagnosticReportQueries]);

  const diagnosticReports = useMemo<DiagnosticReport[]>(() => {
    if (!diagnosticReportsBundle) return [];
    return extractDiagnosticReportsFromBundle(diagnosticReportsBundle);
  }, [diagnosticReportsBundle]);

  // Enrich the grouped investigations with diagnostic report info (reportId)
  const updatedRadiologyInvestigations = useMemo(() => {
    return processedInvestigations.map((group) => ({
      ...group,
      investigations: updateInvestigationsWithReportInfo(
        group.investigations,
        diagnosticReports,
      ) as RadiologyInvestigationViewModel[],
    }));
  }, [processedInvestigations, diagnosticReports]);

  const handleRadiologyResultClick = () => {
    dispatchAuditEvent({
      eventType: AUDIT_LOG_EVENT_DETAILS.VIEWED_RADIOLOGY_RESULTS
        .eventType as AuditEventType,
      patientUuid: patientUUID!,
    });
  };

  const renderResultsCell = (
    investigation: RadiologyInvestigationViewModel,
    primaryInvestigation?: RadiologyInvestigationViewModel,
  ) => {
    const availableStudies = getAvailableImagingStudies(
      investigation.imagingStudies,
    );
    const hasViewImagesLink = availableStudies.length > 0 && pacsViewerUrl;

    const isPrimaryOrder = !primaryInvestigation;
    let showViewReportLink = false;

    if (groupLinkedOrders && !showInlineReport) {
      showViewReportLink = !!investigation.reportIds?.[0] && isPrimaryOrder;
    } else if (!showInlineReport) {
      showViewReportLink = !!investigation.reportIds?.[0];
    }

    const hasImagingStudyId =
      investigation.imagingStudies &&
      investigation.imagingStudies.length > 0 &&
      investigation.imagingStudies[0]?.id;

    const reportExists = primaryInvestigation
      ? !!primaryInvestigation.reportIds?.[0]
      : !!investigation.reportIds?.[0];

    const showQALink = reportExists && hasImagingStudyId;

    if (hasViewImagesLink || showViewReportLink || showQALink) {
      return (
        <div
          id={`${investigation.id}-results`}
          data-testid={`${investigation.id}-results-test-id`}
          className={styles.resultsCell}
        >
          {hasViewImagesLink &&
            availableStudies.map((study, index) => {
              const viewerUrl = pacsViewerUrl.replace(
                '{{StudyInstanceUIDs}}',
                study.StudyInstanceUIDs,
              );
              return (
                <Link
                  key={study.id}
                  href={viewerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  id={`${investigation.id}-result-link-${index}`}
                  testId={`${investigation.id}-result-link-${index}-test-id`}
                  onClick={() => handleRadiologyResultClick()}
                >
                  {t('RADIOLOGY_VIEW_IMAGES')}
                </Link>
              );
            })}
          {showQALink && (
            <Link
              id={`${investigation.id}-view-qa-link`}
              testId={`${investigation.id}-view-qa-link-test-id`}
              onClick={() => {
                setSelectedInvestigation(investigation);
                setModalType(ModalType.QA);
                handleRadiologyResultClick();
              }}
            >
              {t('RADIOLOGY_VIEW_QA')}
            </Link>
          )}
          {showViewReportLink && (
            <Link
              id={`${investigation.id}-view-report-link`}
              testId={`${investigation.id}-view-report-link-test-id`}
              onClick={() => {
                setSelectedInvestigation(investigation);
                setModalType(ModalType.REPORT);
                handleRadiologyResultClick();
              }}
            >
              {t('RADIOLOGY_VIEW_REPORT')}
            </Link>
          )}
        </div>
      );
    }

    return (
      <span
        id={`${investigation.id}-results`}
        data-testid={`${investigation.id}-results-test-id`}
      >
        --
      </span>
    );
  };

  const isCancelAllowed = (
    investigation: RadiologyInvestigationViewModel,
    primaryInvestigation?: RadiologyInvestigationViewModel,
  ) =>
    !primaryInvestigation &&
    !investigation.basedOn?.length &&
    investigation.status !== 'completed' &&
    investigation.status !== 'revoked';

  const handleCancelOrder = (
    investigation: RadiologyInvestigationViewModel,
  ) => {
    const orderToCancel: ServiceRequest = {
      resourceType: 'ServiceRequest',
      id: investigation.id,
      status: 'active',
      intent: 'order',
      subject: { reference: `Patient/${patientUUID}` },
      code: { text: investigation.testName },
      requester: { display: investigation.orderedBy },
      occurrencePeriod: { start: investigation.orderedDate },
      category: [{ text: categoryName }],
    };
    dispatchConsultationStart({
      context: { encounterType: CANCEL_ORDER_ENCOUNTER_TYPE },
      action: { type: 'delete', resources: [orderToCancel] },
    });
  };

  // Beside the test name of a cancelled order: the note captured when the order was placed, then
  // the cancellation reason and note, then below them the date it was cancelled and by whom.
  const renderCancellationTooltip = (
    investigation: RadiologyInvestigationViewModel,
  ) => {
    const cancellation = cancellationDetailsByOrderId.get(investigation.id);
    if (investigation.status !== 'revoked' || !cancellation) return null;

    const cancelledOn =
      cancellation.cancelledOn &&
      formatDateTime(cancellation.cancelledOn, t).formattedResult;
    const cancelledOnBy = [
      cancelledOn,
      cancellation.cancelledBy &&
        `${t('RADIOLOGY_CANCELLED_BY')} ${cancellation.cancelledBy}`,
    ]
      .filter(Boolean)
      .join(' ');
    // Cancelling also stores the cancellation note on the order as its fulfiller comment, which
    // the server returns as a note of the order, so an order without a note of its own would
    // show the cancellation note twice.
    const orderNote =
      investigation.note !== cancellation.note ? investigation.note : undefined;
    const reasonAndNote = [cancellation.reason, cancellation.note].filter(
      Boolean,
    );
    if (reasonAndNote.length === 0 && !cancelledOnBy) return null;

    return (
      <TooltipIcon
        iconName="fa-file-lines"
        content={
          <span
            className={styles.cancellationDetails}
            data-testid={`${investigation.id}-cancellation-details`}
          >
            {orderNote && (
              <span className={styles.cancellationOrderNote}>{orderNote}</span>
            )}
            <span>{t('RADIOLOGY_CANCELLATION_NOTE')}</span>
            {reasonAndNote.map((line) => (
              <span key={line}>{line}</span>
            ))}
            {cancelledOnBy && (
              <span className={styles.cancellationFooter}>{cancelledOnBy}</span>
            )}
          </span>
        }
        ariaLabel={t('RADIOLOGY_CANCELLATION_NOTE')}
        testId={`${investigation.id}-cancellation-tooltip`}
      />
    );
  };

  const renderStatusCell = (investigation: RadiologyInvestigationViewModel) => (
    <StatusTag
      label={t(
        STATUS_TRANSLATION_MAP[investigation.status as ServiceRequestStatus],
      )}
      dotClassName={getStatusDotClassName(investigation.status, styles)}
      testId={`${investigation.id}-status`}
    />
  );

  const renderCell = (
    investigation: RadiologyInvestigationViewModel,
    cellId: string,
    primaryInvestigation?: RadiologyInvestigationViewModel,
  ) => {
    switch (cellId) {
      case 'testName':
        return (
          <div
            id={`${investigation.id}-test-name`}
            data-testid={`${investigation.id}-test-name-test-id`}
          >
            <p className={styles.investigationName}>
              <span>{investigation.testName}</span>
              {renderCancellationTooltip(investigation) ??
                (investigation.note && (
                  <TooltipIcon
                    iconName="fa-file-lines"
                    content={investigation.note}
                    ariaLabel={investigation.note}
                  />
                ))}
            </p>
            {investigation.priority === 'stat' && (
              <Tag
                id={`${investigation.id}-priority`}
                testId={`${investigation.id}-priority-test-id`}
                type="red"
              >
                {t('RADIOLOGY_PRIORITY_URGENT')}
              </Tag>
            )}
          </div>
        );
      case 'results':
        return renderResultsCell(investigation, primaryInvestigation);
      case 'orderedBy':
        return (
          <span
            id={`${investigation.id}-ordered-by`}
            data-testid={`${investigation.id}-ordered-by-test-id`}
          >
            {investigation.orderedBy}
          </span>
        );
      case 'orderedOn':
        return (
          <span
            id={`${investigation.id}-ordered-on`}
            data-testid={`${investigation.id}-ordered-on-test-id`}
          >
            {formatDateTime(investigation.orderedDate, t, true).formattedResult}
          </span>
        );
      case 'status':
        return renderStatusCell(investigation);
      case 'actions':
        if (!isCancelAllowed(investigation, primaryInvestigation)) return null;
        return (
          <OverflowMenu
            id={`${investigation.id}-actions-menu`}
            testId={`${investigation.id}-actions-menu`}
            aria-label={t('RADIOLOGY_ACTIONS_MENU_LABEL')}
            flipped
            size="sm"
          >
            <OverflowMenuItem
              id={`${investigation.id}-action-cancel`}
              testId={`${investigation.id}-action-cancel`}
              itemText={t('RADIOLOGY_CANCEL_ORDER_ACTION')}
              isDelete={false}
              onClick={() => handleCancelOrder(investigation)}
            />
          </OverflowMenu>
        );
      default:
        return null;
    }
  };

  if (
    loading ||
    hasError ||
    processedInvestigations.length === 0 ||
    emptyEncounterFilter
  ) {
    return (
      <div
        id="radiology-investigations-table"
        data-testid="radiology-investigations-table-test-id"
        aria-label="radiology-investigations-table-aria-label"
      >
        <SortableDataTable
          headers={headers}
          ariaLabel={t('RADIOLOGY_INVESTIGATION_HEADING')}
          rows={[]}
          loading={loading}
          errorStateMessage={errorMessage}
          emptyStateMessage={t('NO_RADIOLOGY_INVESTIGATIONS')}
          renderCell={renderCell}
          className={styles.radiologyInvestigationTableBody}
          dataTestId="radiology-investigations-table"
        />
      </div>
    );
  }

  const reportedOnDate =
    selectedInvestigation?.reportedDate &&
    formatDateTime(selectedInvestigation.reportedDate, t, true).formattedResult;

  const qaRecordedOnDate =
    qaRecordedDate && formatDateTime(qaRecordedDate, t, true).formattedResult;

  const reportedBy = selectedInvestigation?.reportedBy;

  const renderExpandedContent = (
    investigation: RadiologyInvestigationViewModel,
  ) => {
    const hasLinkedOrders =
      investigation.linkedOrders && investigation.linkedOrders.length > 0;
    const isCompleted = investigation.status === 'completed';
    const hasReport = !!investigation.reportIds?.[0];
    const showLinkedOrders = groupLinkedOrders && hasLinkedOrders;
    const showReport = showInlineReport && isCompleted && hasReport;

    if (!showLinkedOrders && !showReport) {
      return null;
    }

    return (
      <ExpandedContentForPrimaryOrder
        investigation={investigation}
        headers={headers}
        renderCell={renderCell}
        showLinkedOrders={showLinkedOrders!}
        showReport={showReport}
      />
    );
  };

  return (
    <div
      id="radiology-investigations-table"
      data-testid="radiology-investigations-table-test-id"
      aria-label="radiology-investigations-table-aria-label"
    >
      <Accordion align="start" aria-label={'accordion-radiology-investigation'}>
        {updatedRadiologyInvestigations.map((investigationsByDate, index) => {
          const { date, investigations } = investigationsByDate;

          return (
            <AccordionItem
              title={date}
              key={date}
              className={styles.customAccordianItem}
              testId={'accordian-table-title'}
              aria-label={`accordian-title-${date}`}
              open={openAccordionIndices.has(index)}
              onHeadingClick={() => {
                setOpenAccordionIndices((prev) => {
                  const newSet = new Set(prev);
                  if (newSet.has(index)) {
                    newSet.delete(index);
                  } else {
                    newSet.add(index);
                  }
                  return newSet;
                });
              }}
            >
              {groupLinkedOrders || showInlineReport ? (
                <ExpandableDataTable
                  headers={headers}
                  ariaLabel={t('RADIOLOGY_INVESTIGATION_HEADING')}
                  rows={investigations}
                  loading={isLoading}
                  errorStateMessage={''}
                  sortable={sortable}
                  emptyStateMessage={t('NO_RADIOLOGY_INVESTIGATIONS')}
                  renderCell={renderCell}
                  renderExpandedContent={renderExpandedContent}
                  initialExpandedRows={
                    investigations.length > 0 ? [investigations[0].id] : []
                  }
                  className={styles.radiologyInvestigationTableBody}
                  dataTestId={`radiology-investigations-expandable-table-${date}`}
                />
              ) : (
                <SortableDataTable
                  headers={headers}
                  ariaLabel={t('RADIOLOGY_INVESTIGATION_HEADING')}
                  rows={investigations}
                  loading={isLoading}
                  errorStateMessage={''}
                  sortable={sortable}
                  emptyStateMessage={t('NO_RADIOLOGY_INVESTIGATIONS')}
                  renderCell={renderCell}
                  className={styles.radiologyInvestigationTableBody}
                  dataTestId={`radiology-investigations-table-${date}`}
                />
              )}
            </AccordionItem>
          );
        })}
      </Accordion>

      {selectedInvestigation?.reportIds?.[0] &&
        modalType === ModalType.REPORT && (
          <Modal
            open={!!selectedInvestigation}
            onRequestClose={() => {
              setSelectedInvestigation(null);
              setModalType(null);
            }}
            passiveModal
            modalLabel={`${t('RECORDED_ON')} : ${reportedOnDate}  | ${t('RECORDED_BY')}: ${reportedBy}`}
            modalHeading={selectedInvestigation.testName}
            testId="diagnostic-report-modal"
            size="lg"
            id="modalIdForActionAreaLayout"
            portalId={'main-display-area'}
          >
            <Modal.Body>
              <RadiologyInvestigationReport
                reportId={selectedInvestigation.reportIds[0]}
              />
            </Modal.Body>
          </Modal>
        )}

      {selectedInvestigation && modalType === ModalType.QA && (
        <Modal
          open={!!selectedInvestigation}
          onRequestClose={() => {
            setSelectedInvestigation(null);
            setModalType(null);
            setQaRecordedDate(undefined);
          }}
          passiveModal
          modalLabel={
            qaRecordedDate
              ? `${t('RECORDED_ON')} : ${qaRecordedOnDate} | ${t('RECORDED_BY')}: ${reportedBy}`
              : `${t('RECORDED_BY')}: ${reportedBy}`
          }
          modalHeading={t('RADIOLOGY_QUALITY_ASSESSMENT')}
          testId="quality-assessment-modal"
          size="lg"
          id="modalIdForActionAreaLayout"
          portalId={'main-display-area'}
        >
          <Modal.Body>
            <QualityAssessment
              imagingStudyId={selectedInvestigation.imagingStudies![0].id}
              onDateLoaded={setQaRecordedDate}
            />
          </Modal.Body>
        </Modal>
      )}
    </div>
  );
};

export default RadiologyInvestigationTable;
