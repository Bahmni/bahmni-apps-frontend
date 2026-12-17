import {
  DataTable,
  TooltipIcon,
  Accordion,
  AccordionItem,
  Tag,
  StatusTag,
} from '@bahmni/design-system';
import {
  filterReplacementEntries,
  getFormattedError,
  getCategoryUuidFromOrderTypes,
  getServiceRequests,
  groupByDate,
  shouldEnableEncounterFilter,
  useTranslation,
  useSubscribeConsultationSaved,
  formatDateTime,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import React, { useCallback, useEffect, useMemo } from 'react';

import { useCancellationDetails } from '../hooks/useCancellationDetails';
import { usePatientUUID } from '../hooks/usePatientUUID';
import { useNotification } from '../notification';
import { Actions, useOrderActions } from '../orderActions';
import { WidgetProps } from '../registry/model';
import TaskList from '../tasks/TaskList';
import {
  getOrderTooltipData,
  hasCancellationDetails,
} from '../utils/Investigations';
import {
  ServiceRequestViewModel,
  ServiceRequestStatus,
  STATUS_TRANSLATION_MAP,
} from './models';
import styles from './styles/GenericServiceRequestTable.module.scss';
import {
  getStatusDotClassName,
  mapServiceRequest,
  sortServiceRequestsByPriority,
} from './utils';

export const genericServiceRequestQueryKeys = (
  categoryUuid: string,
  patientUUID: string,
  encounterUuids?: string[],
) =>
  ['genericServiceRequest', categoryUuid, patientUUID, encounterUuids] as const;

const fetchServiceRequests = async (
  categoryUuid: string,
  patientUUID: string,
  encounterUuids?: string[],
): Promise<ServiceRequestViewModel[]> => {
  const response = await getServiceRequests(
    categoryUuid,
    patientUUID,
    encounterUuids,
  );
  return mapServiceRequest(response);
};

/**
 * Component to display patient service requests grouped by date in accordion format
 * Each accordion item contains a SortableDataTable with service requests for that date
 */
const GenericServiceRequestTable: React.FC<WidgetProps> = ({
  config,
  episodeOfCareUuids,
  encounterUuids,
  visitUuids,
}) => {
  const { t } = useTranslation();
  const patientUUID = usePatientUUID();
  const { addNotification } = useNotification();
  const categoryName = (config?.orderType as string) || '';
  const showTasks = config?.showTasks === true;
  const tasksControlConfig = config?.tasksControlConfig as
    | Record<string, unknown>
    | undefined;
  const { permittedActions, hasActions } = useOrderActions(config);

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
    data,
    isLoading: isLoadingServiceRequests,
    isError: isServiceRequestsError,
    error: serviceRequestsError,
    refetch,
  } = useQuery({
    queryKey: genericServiceRequestQueryKeys(
      categoryUuid!,
      patientUUID!,
      encounterUuids,
    ),
    enabled: !!patientUUID && !!categoryUuid,
    queryFn: () =>
      fetchServiceRequests(categoryUuid!, patientUUID!, encounterUuids),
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

  useEffect(() => {
    if (isOrderTypesError) {
      const { message } = getFormattedError(orderTypesError);
      addNotification({
        title: t('ERROR_DEFAULT_TITLE'),
        message,
        type: 'error',
      });
    }
    if (isServiceRequestsError) {
      const { message } = getFormattedError(serviceRequestsError);
      addNotification({
        title: t('ERROR_DEFAULT_TITLE'),
        message,
        type: 'error',
      });
    }
  }, [
    isOrderTypesError,
    orderTypesError,
    isServiceRequestsError,
    serviceRequestsError,
    addNotification,
    t,
  ]);

  const serviceRequests = useMemo(() => data ?? [], [data]);
  const cancellationDetailsByOrderId = useCancellationDetails(serviceRequests);
  const isLoading = isLoadingOrderTypes || isLoadingServiceRequests;
  const isError = isOrderTypesError || isServiceRequestsError;
  const error = orderTypesError ?? serviceRequestsError;

  const headers = useMemo(
    () => [
      {
        key: 'testName',
        header: t('SERVICE_REQUEST_TEST_NAME'),
        enableSorting: true,
      },
      {
        key: 'orderedBy',
        header: t('SERVICE_REQUEST_ORDERED_BY'),
        enableSorting: true,
      },
      {
        key: 'orderedOn',
        header: t('SERVICE_REQUEST_ORDERED_ON'),
        enableSorting: true,
      },
      {
        key: 'status',
        header: t('SERVICE_REQUEST_ORDERED_STATUS'),
        enableSorting: true,
      },
      ...(hasActions
        ? [{ key: 'actions', header: t('ACTIONS'), enableSorting: false }]
        : []),
    ],
    [t, hasActions],
  );

  const processedServiceRequests = useMemo(() => {
    const filteredRequests = filterReplacementEntries(
      serviceRequests,
      (request) => request.replaces,
    );

    const grouped = groupByDate(
      filteredRequests,
      (request: ServiceRequestViewModel) => {
        const result = formatDateTime(request.orderedDate, t);
        return result.formattedResult;
      },
    );

    const sortedGroups = grouped.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );

    const groupedData = sortedGroups.map((group) => ({
      date: group.date,
      requests: group.items,
    }));

    return groupedData.map((requestsByDate) => ({
      ...requestsByDate,
      requests: sortServiceRequestsByPriority(requestsByDate.requests),
    }));
  }, [serviceRequests, t]);

  const renderOrderTooltip = useCallback(
    (request: ServiceRequestViewModel) => {
      const details = cancellationDetailsByOrderId.get(request.id);
      const cancellationData =
        request.status === ServiceRequestStatus.Revoked &&
        hasCancellationDetails(details)
          ? details
          : undefined;
      const tooltipData = getOrderTooltipData(
        request.note,
        cancellationData,
        t,
      );
      if (!tooltipData) return null;
      const { orderNote, cancelledOnBy, reasonAndNote } = tooltipData;

      return (
        <TooltipIcon
          iconName="fa-file-lines"
          content={
            <span
              className={styles.tooltipContent}
              data-testid={`${request.id}-note-tooltip-content`}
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
          testId={`${request.id}-note-tooltip`}
        />
      );
    },
    [cancellationDetailsByOrderId, t],
  );

  const renderCell = useCallback(
    (request: ServiceRequestViewModel, cellId: string) => {
      switch (cellId) {
        case 'testName': {
          return (
            <>
              <p className={styles.requestName}>
                <span>{request.testName}</span>
                {renderOrderTooltip(request)}
              </p>
              {request.priority === 'stat' && (
                <Tag type="red">{t('SERVICE_REQUEST_PRIORITY_URGENT')}</Tag>
              )}
            </>
          );
        }
        case 'orderedBy':
          return request.orderedBy;
        case 'orderedOn':
          return request.orderedDate
            ? formatDateTime(request.orderedDate, t, true).formattedResult
            : '-';
        case 'status':
          return (
            <StatusTag
              label={t(
                STATUS_TRANSLATION_MAP[request.status as ServiceRequestStatus],
              )}
              dotClassName={getStatusDotClassName(request.status, styles)}
              testId={`${request.id}-status`}
            />
          );
        case 'actions':
          return (
            <Actions
              actions={permittedActions.filter(
                (action) =>
                  action.type !== 'cancel' ||
                  (request.status !== ServiceRequestStatus.Completed &&
                    request.status !== ServiceRequestStatus.Revoked),
              )}
              orderId={request.id}
              serviceRequest={request.serviceRequest}
              categoryName={categoryName}
            />
          );

        default:
          return null;
      }
    },
    [t, renderOrderTooltip, permittedActions, categoryName],
  );

  return (
    <div
      id="generic-service-request-table"
      data-testid="generic-service-request-table"
    >
      {isLoading ||
      !!isError ||
      processedServiceRequests.length === 0 ||
      emptyEncounterFilter ? (
        <DataTable
          columns={headers}
          ariaLabel={t('SERVICE_REQUEST_HEADING')}
          rows={[]}
          loading={isLoading}
          errorStateMessage={isError ? error?.message : undefined}
          emptyStateMessage={t('NO_SERVICE_REQUESTS')}
          renderCell={renderCell}
          className={styles.serviceRequestTableBody}
          dataTestId="generic-service-request-table"
        />
      ) : (
        <Accordion align="start">
          {processedServiceRequests.map((requestsByDate, index) => {
            const { date, requests } = requestsByDate;

            return (
              <AccordionItem
                title={date}
                key={date}
                className={styles.customAccordianItem}
                testId={'accordian-table-title'}
                open={index === 0}
              >
                <DataTable
                  columns={headers}
                  rows={requests}
                  ariaLabel={t('SERVICE_REQUEST_HEADING')}
                  dataTestId={`generic-service-request-table-${date}`}
                  loading={isLoading}
                  errorStateMessage={''}
                  emptyStateMessage={t('NO_SERVICE_REQUESTS')}
                  renderCell={renderCell}
                  shouldRowBeExpandable={showTasks ? () => true : undefined}
                  renderExpandedContent={
                    showTasks
                      ? (request) => (
                          <tr>
                            <td className={styles.expandableContentSpacer} />
                            <td
                              colSpan={headers.length}
                              className={styles.expandedContent}
                            >
                              <TaskList
                                config={tasksControlConfig}
                                episodeOfCareUuids={episodeOfCareUuids}
                                encounterUuids={encounterUuids}
                                orderReference={request.id}
                                showEmptyStateMessage={false}
                                disableTaskActions={
                                  request.status ===
                                  ServiceRequestStatus.Revoked
                                }
                              />
                            </td>
                          </tr>
                        )
                      : undefined
                  }
                  initialExpandedRows={
                    showTasks ? requests.map((r) => r.id) : undefined
                  }
                  className={styles.serviceRequestTableBody}
                />
              </AccordionItem>
            );
          })}
        </Accordion>
      )}
    </div>
  );
};

export default GenericServiceRequestTable;
