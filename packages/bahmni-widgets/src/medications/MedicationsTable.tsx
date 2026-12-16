import {
  ExpandableDataTable,
  Accordion,
  AccordionItem,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Tag,
  StatusTag,
  TooltipIcon,
} from '@bahmni/design-system';
import {
  useTranslation,
  groupByDate,
  formatDateTime,
  hasPrivilege,
  MedicationRequest,
  shouldEnableEncounterFilter,
  useSubscribeConsultationSaved,
  ConsultationSavedEventPayload,
  getPatientMedications,
  getTasks,
  camelToScreamingSnakeCase,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import classNames from 'classnames';
import React, { useMemo, useState, useCallback, useEffect } from 'react';
import { usePatientUUID } from '../hooks/usePatientUUID';
import { useNotification } from '../notification';
import { WidgetProps } from '../registry/model';
import TaskList from '../tasks/TaskList';
import { useUserPrivilege } from '../userPrivileges/useUserPrivilege';
import Actions from './components/Actions';
import { MEDICATION_REQUEST_PRIORITY } from './constants';
import { FormattedMedicationRequest, MedicationAction } from './models';
import styles from './styles/MedicationsTable.module.scss';
import {
  formatMedicationRequest,
  getOrderIdsWithTasks,
  sortMedicationsByStatus,
  sortMedicationsByPriority,
  sortMedicationsByDateDistance,
} from './utils';

// Helper function to get severity CSS class
const getMedicationStatusClassName = (status: string): string => {
  switch (status) {
    case 'active':
      return styles.activeStatus;
    case 'on-hold':
      return styles.scheduledStatus;
    case 'cancelled':
      return styles.cancelledStatus;
    case 'completed':
      return styles.completedStatus;
    case 'stopped':
      return styles.stoppedStatus;
    case 'entered-in-error':
    case 'draft':
    case 'unknown':
    default:
      return styles.unknownStatus;
  }
};

const getMedicationStatusKey = (status: string): string => {
  switch (status) {
    case 'active':
      return 'MEDICATIONS_STATUS_ACTIVE';
    case 'on-hold':
      return 'MEDICATIONS_STATUS_SCHEDULED';
    case 'cancelled':
      return 'MEDICATIONS_STATUS_CANCELLED';
    case 'completed':
      return 'MEDICATIONS_STATUS_COMPLETED';
    case 'stopped':
      return 'MEDICATIONS_STATUS_STOPPED';
    case 'entered-in-error':
    case 'draft':
    case 'unknown':
    default:
      return 'MEDICATIONS_STATUS_UNKNOWN';
  }
};

interface MedicationColumn {
  key: string;
  header: string;
  enableSorting?: boolean;
}

const toTableColumnProps = (columns: MedicationColumn[]) => ({
  headers: columns.map(({ key, header }) => ({ key, header })),
  sortable: columns.map(({ key, enableSorting }) => ({
    key,
    sortable: !!enableSorting,
  })),
});

const SORTABLE_COLUMNS = new Set([
  'name',
  'startDate',
  'orderedBy',
  'orderDate',
  'status',
]);

const getAdditionalFieldValue = (
  row: FormattedMedicationRequest,
  key: string,
): string => {
  const value = (row as unknown as Record<string, unknown>)[key];
  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : '';
};

enum MedicationTab {
  ActiveScheduled = 'activeScheduled',
  All = 'all',
}

enum MedicationGroupBy {
  Date = 'date',
  Reason = 'reason',
}

const MEDICATION_TABS = Object.values(MedicationTab);
const SUPPORTED_GROUP_BY = Object.values(MedicationGroupBy);

const TAB_LABEL_KEYS: Record<MedicationTab, string> = {
  [MedicationTab.ActiveScheduled]: 'MEDICATIONS_TAB_ACTIVE_SCHEDULED',
  [MedicationTab.All]: 'MEDICATIONS_TAB_ALL',
};

interface ConfigError {
  key: string;
  values: Record<string, string>;
}

const parseTabs = (
  tabsConfig: unknown,
): { tabs: MedicationTab[]; error?: ConfigError } => {
  if (tabsConfig === undefined) return { tabs: MEDICATION_TABS };
  if (!Array.isArray(tabsConfig) || tabsConfig.length === 0) {
    return {
      tabs: MEDICATION_TABS,
      error: {
        key: 'MEDICATIONS_CONFIG_ERROR_TABS_EMPTY',
        values: { supported: MEDICATION_TABS.join(', ') },
      },
    };
  }
  const isSupported = (tab: unknown): tab is MedicationTab =>
    MEDICATION_TABS.includes(tab as MedicationTab);
  const supported = [...new Set(tabsConfig.filter(isSupported))];
  const unsupported = tabsConfig.filter((tab) => !isSupported(tab));
  return {
    tabs: supported.length > 0 ? supported : MEDICATION_TABS,
    error:
      unsupported.length > 0
        ? {
            key: 'MEDICATIONS_CONFIG_ERROR_TABS_UNSUPPORTED',
            values: { tabs: unsupported.join(', ') },
          }
        : undefined,
  };
};

const parseGroupBy = (
  groupBy: unknown,
): { groupBy?: MedicationGroupBy; error?: ConfigError } => {
  if (groupBy === undefined) return { groupBy: MedicationGroupBy.Date };
  return SUPPORTED_GROUP_BY.includes(groupBy as MedicationGroupBy)
    ? { groupBy: groupBy as MedicationGroupBy }
    : {
        error: {
          key: 'MEDICATIONS_CONFIG_ERROR_GROUP_BY_UNSUPPORTED',
          values: { groupBy: String(groupBy) },
        },
      };
};

interface MedicationGroup {
  groupKey: string;
  medications: FormattedMedicationRequest[];
}

const MedicationsTable: React.FC<WidgetProps> = ({
  config,
  episodeOfCareUuids,
  encounterUuids,
  canEditOrCreate: canEditEncounter = false,
  activeEncounterUuid = null,
  disableActions = false,
}) => {
  const { t } = useTranslation();
  const patientUUID = usePatientUUID();
  const { addNotification } = useNotification();
  const { userPrivileges } = useUserPrivilege();
  const code = (config?.code as string[]) || [];
  const showTasks = config?.showTasks === true;
  const tasksControlConfig = config?.tasksControlConfig as
    | Record<string, unknown>
    | undefined;
  const actions = (config?.actions as MedicationAction[]) ?? [];
  const permittedActions = useMemo(
    () =>
      actions.filter((action) =>
        hasPrivilege(userPrivileges, action.requiredPrivilege),
      ),
    [actions, userPrivileges],
  );
  const additionalFieldsConfig = config?.additionalFields;
  const additionalFields = useMemo(() => {
    if (!Array.isArray(additionalFieldsConfig)) return [];
    const fields = additionalFieldsConfig
      .filter((field): field is string => typeof field === 'string')
      .map((field) => field.trim())
      .filter((field) => field !== '');
    return [...new Set(fields)];
  }, [additionalFieldsConfig]);
  const hasActions = permittedActions.length > 0;
  const tabsConfig = config?.tabs;
  const groupByConfig = config?.groupBy;
  const { tabs, error: tabsError } = useMemo(
    () => parseTabs(tabsConfig),
    [tabsConfig],
  );
  const { groupBy, error: groupByError } = useMemo(
    () => parseGroupBy(groupByConfig),
    [groupByConfig],
  );
  const configError = useMemo(
    () =>
      [tabsError, groupByError]
        .filter((e): e is ConfigError => !!e)
        .map(({ key, values }) => t(key, values))
        .join('; '),
    [tabsError, groupByError, t],
  );
  const editAction = permittedActions.find((a) => a.type === 'edit');
  const canEdit = !!editAction;

  const [selectedIndex, setSelectedIndex] = useState(0);

  const emptyEncounterFilter = shouldEnableEncounterFilter(
    episodeOfCareUuids,
    encounterUuids,
  );

  // Use TanStack Query for data fetching and caching
  // includeRelated=true fetches related Medication resources with form information
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['medications', patientUUID!, code, encounterUuids],
    enabled: !!patientUUID,
    queryFn: () =>
      getPatientMedications(patientUUID!, code, encounterUuids!, true),
  });

  // Handle errors with notifications
  useEffect(() => {
    if (isError) {
      addNotification({
        title: t('ERROR_DEFAULT_TITLE'),
        message: error.message,
        type: 'error',
      });
    }
  }, [isError, error, addNotification]);

  const { data: orderIdsWithTasksData, refetch: refetchTasks } = useQuery({
    queryKey: ['medicationOrderTasks', patientUUID, encounterUuids],
    enabled: showTasks && !!patientUUID && !emptyEncounterFilter,
    queryFn: async () =>
      getOrderIdsWithTasks(
        await getTasks(patientUUID!, undefined, encounterUuids),
      ),
  });
  const orderIdsWithTasks = useMemo(
    () => new Set(orderIdsWithTasksData ?? []),
    [orderIdsWithTasksData],
  );

  useEffect(() => {
    if (configError) {
      addNotification({
        title: t('ERROR_DEFAULT_TITLE'),
        message: t('MEDICATIONS_INVALID_CONFIG', { details: configError }),
        type: 'error',
      });
    }
  }, [configError, addNotification, t]);

  useSubscribeConsultationSaved(
    (payload: ConsultationSavedEventPayload) => {
      if (
        payload.patientUUID === patientUUID &&
        (payload.updatedResources.medications ||
          payload.updatedResources.immunizationHistory)
      ) {
        refetch();
        if (showTasks) refetchTasks();
      }
    },
    [patientUUID, refetch, refetchTasks, showTasks],
  );

  const medications = data ?? [];

  const handleTabChange = (selectedIndex: number) => {
    setSelectedIndex(selectedIndex);
  };

  const groupMedicationsByDate = useCallback(
    (medications: FormattedMedicationRequest[]): MedicationGroup[] => {
      const grouped = groupByDate(medications, (medication) => {
        return formatDateTime(medication.orderDate, t).formattedResult;
      });

      // Sort by date descending (most recent first) using the raw orderDate
      // from the first item in each group, since group.date is a formatted
      // display string (e.g. "Today") that cannot be parsed by new Date().
      const sortedGroups = grouped.sort((a, b) => {
        const dateA = new Date(a.items[0]?.orderDate ?? 0).getTime();
        const dateB = new Date(b.items[0]?.orderDate ?? 0).getTime();
        return dateB - dateA;
      });

      // Sort medications within each group by priority
      sortedGroups.forEach((group) => {
        group.items = sortMedicationsByPriority(group.items);
      });

      // Sort medications within each group by status
      sortedGroups.forEach((group) => {
        group.items = sortMedicationsByStatus(group.items);
      });
      return sortedGroups.map((group) => ({
        groupKey: group.date,
        medications: group.items,
      }));
    },
    [t],
  );

  const groupMedicationsByReason = useCallback(
    (medications: FormattedMedicationRequest[]): MedicationGroup[] => {
      const time = (m: FormattedMedicationRequest) =>
        new Date(m.orderDate || 0).getTime() || 0;
      const latest = (items: FormattedMedicationRequest[]) =>
        Math.max(...items.map(time));
      const byReason = new Map<string, FormattedMedicationRequest[]>();
      const withoutReason: FormattedMedicationRequest[] = [];

      medications.forEach((medication) => {
        const reason = medication.reason?.trim();
        if (!reason) {
          withoutReason.push(medication);
          return;
        }
        byReason.set(reason, [...(byReason.get(reason) ?? []), medication]);
      });

      const groups = [...byReason.entries()]
        .sort(([, a], [, b]) => latest(b) - latest(a))
        .map(([reason, items]) => ({
          groupKey: reason,
          medications: sortMedicationsByStatus(
            sortMedicationsByPriority(items),
          ),
        }));

      if (withoutReason.length > 0) {
        withoutReason.sort((a, b) => time(b) - time(a));
        groups.push({
          groupKey: t('MEDICATIONS_REASON_UNSPECIFIED'),
          medications: sortMedicationsByStatus(
            sortMedicationsByPriority(withoutReason),
          ),
        });
      }
      return groups;
    },
    [t],
  );

  const isGroupedByReason = groupBy === MedicationGroupBy.Reason;

  const processGroupedMedications = useCallback(
    (medications: FormattedMedicationRequest[]) => {
      if (!medications || medications.length === 0) return [];

      return isGroupedByReason
        ? groupMedicationsByReason(medications)
        : groupMedicationsByDate(medications);
    },
    [isGroupedByReason, groupMedicationsByDate, groupMedicationsByReason],
  );

  const { baseColumns, activeColumns } = useMemo(() => {
    const base: MedicationColumn[] = [
      { key: 'name', header: t('MEDICATIONS_MEDICINE_NAME') },
      { key: 'dosage', header: t('MEDICATIONS_DOSAGE') },
      { key: 'instruction', header: t('MEDICATIONS_INSTRUCTIONS') },
      { key: 'startDate', header: t('MEDICATIONS_START_DATE') },
      { key: 'orderedBy', header: t('MEDICATIONS_ORDERED_BY') },
      { key: 'orderDate', header: t('MEDICATIONS_ORDERED_ON') },
      { key: 'status', header: t('MEDICATIONS_STATUS') },
      ...additionalFields.map((field) => ({
        key: field,
        header: t(`MEDICATIONS_${camelToScreamingSnakeCase(field)}`),
      })),
    ];
    const withSorting = base.map((col) => ({
      ...col,
      enableSorting: SORTABLE_COLUMNS.has(col.key),
    }));
    return {
      baseColumns: withSorting,
      activeColumns: hasActions
        ? [
            ...withSorting,
            { key: 'actions', header: t('MEDICATIONS_WIDGET_COL_ACTIONS') },
          ]
        : withSorting,
    };
  }, [hasActions, additionalFields, t]);

  const getExpandableProps = (
    rows: FormattedMedicationRequest[],
    columnCount: number,
  ) => {
    const rowsWithTasks = rows.filter((row) => orderIdsWithTasks.has(row.id));
    if (!showTasks || rowsWithTasks.length === 0) {
      return { key: 'default', props: {} };
    }

    const props = {
      renderExpandedContent: (row: FormattedMedicationRequest) =>
        orderIdsWithTasks.has(row.id) && (
          <tr data-testid={`medication-tasks-${row.id}`}>
            <td className={styles.expandableContentSpacer} />
            <td colSpan={columnCount} className={styles.expandedContent}>
              <TaskList
                config={tasksControlConfig}
                episodeOfCareUuids={episodeOfCareUuids}
                encounterUuids={encounterUuids}
                orderReference={row.id}
                showEmptyStateMessage={false}
              />
            </td>
          </tr>
        ),
      initialExpandedRows: rowsWithTasks.map((row) => row.id),
    };
    return {
      key: `expandable-${rowsWithTasks.map((row) => row.id).join(',')}`,
      props,
    };
  };

  const formattedMedications = useMemo(() => {
    if (!medications) return [];
    return medications.map((m: MedicationRequest) =>
      formatMedicationRequest(m),
    );
  }, [medications]);

  // Format and sort allergies for display
  const allMedications = useMemo(() => {
    if (!medications) return [];
    const formatted = formattedMedications;
    return sortMedicationsByStatus(formatted);
  }, [medications, formattedMedications]);

  const activeAndScheduledMedications = useMemo(() => {
    const activeMedicationsByDate = sortMedicationsByDateDistance(
      allMedications.filter((medication) => medication.status === 'active'),
    );
    const activeMedications = sortMedicationsByPriority(
      activeMedicationsByDate,
    );
    const scheduledMedications = sortMedicationsByPriority(
      allMedications.filter((medication) => medication.status === 'on-hold'),
    );
    return [...activeMedications, ...scheduledMedications];
  }, [allMedications]);

  const editableMedications = useMemo(() => {
    if (!canEdit || !canEditEncounter || !activeEncounterUuid) return [];
    return activeAndScheduledMedications.filter(
      (m) =>
        (m.status === 'active' || m.status === 'on-hold') &&
        m.fhirResource?.encounter?.reference?.endsWith(activeEncounterUuid),
    );
  }, [
    activeAndScheduledMedications,
    canEdit,
    canEditEncounter,
    activeEncounterUuid,
  ]);

  const isEditable = useCallback(
    (medication: FormattedMedicationRequest) =>
      editableMedications.some((m) => m.id === medication.id),
    [editableMedications],
  );

  const processedAllMedications = useMemo(() => {
    return processGroupedMedications(allMedications);
  }, [allMedications, processGroupedMedications]);

  const renderCell = (row: FormattedMedicationRequest, key: string) => {
    switch (key) {
      case 'name':
        return (
          <>
            <div className={styles.medicationName}>
              <span>{row.name}</span>
              {(!!row.note || !!row.cancellationNote) && (
                <TooltipIcon
                  iconName="fa-file-lines"
                  ariaLabel={[row.cancellationNote, row.note]
                    .filter(Boolean)
                    .join(' | ')}
                  content={
                    <>
                      {row.cancellationNote && (
                        <div>
                          <strong>{t('MEDICATIONS_CANCELLATION_NOTE')}:</strong>{' '}
                          {row.cancellationNote}
                        </div>
                      )}
                      {row.note && (
                        <div>
                          <strong>{t('MEDICATIONS_ORDER_NOTE')}:</strong>{' '}
                          {row.note}
                        </div>
                      )}
                    </>
                  }
                />
              )}
            </div>
            <p className={styles.medicineDetails}>
              {row.doseForm
                ? `${row.doseForm} | ${row.quantity}`
                : row.quantity}
            </p>
            {row.priority === MEDICATION_REQUEST_PRIORITY.STAT && (
              <Tag className={styles.STAT}>STAT</Tag>
            )}
            {row.asNeeded && <Tag className={styles.PRN}>PRN</Tag>}
          </>
        );
      case 'dosage': {
        const dosageClassName = styles.columnDataBold;
        if (typeof row.dosage === 'string') {
          return <p className={dosageClassName}>{row.dosage}</p>;
        }
        if (
          row.dosage &&
          typeof row.dosage === 'object' &&
          'value' in row.dosage &&
          'unit' in row.dosage
        ) {
          const dosage = row.dosage as { value: number; unit: string };
          return (
            <p className={dosageClassName}>
              {dosage.value} {dosage.unit}
            </p>
          );
        }
        return (
          <p className={dosageClassName}>
            {t('MEDICATIONS_TABLE_NOT_AVAILABLE')}
          </p>
        );
      }
      case 'instruction':
        return row.instruction;
      case 'startDate':
        return formatDateTime(row.startDate, t).formattedResult;
      case 'orderedBy':
        return row.orderedBy;
      case 'orderDate':
        return formatDateTime(row.orderDate, t).formattedResult;
      case 'status':
        return (
          <>
            <StatusTag
              testId={`medication-status-${row.id}`}
              label={t(getMedicationStatusKey(row.status))}
              dotClassName={getMedicationStatusClassName(row.status)}
            />
            {(row.status === 'stopped' || row.status === 'cancelled') && (
              <div className={styles.stopDetails}>
                {row.dateStopped && (
                  <span className={styles.stopReasonText}>
                    {t('MEDICATIONS_STOPPED_ON')}{' '}
                    {formatDateTime(row.dateStopped, t).formattedResult}
                  </span>
                )}
                {row.stopReason && (
                  <span className={styles.stopReasonText}>
                    {t('MEDICATIONS_STOPPED_DUE_TO')} {row.stopReason}
                  </span>
                )}
              </div>
            )}
          </>
        );
      case 'actions':
        return (
          <Actions
            actions={actions}
            medication={row.fhirResource}
            disabledActionTypes={[
              ...(isEditable(row) ? [] : ['edit']),
              ...(disableActions || !['active', 'on-hold'].includes(row.status)
                ? ['stop']
                : []),
            ]}
          />
        );
      default:
        return getAdditionalFieldValue(row, key);
    }
  };

  const showActionsInAll = !tabs.includes(MedicationTab.ActiveScheduled);
  const allColumns = showActionsInAll ? activeColumns : baseColumns;

  const renderFlatTable = (
    columns: MedicationColumn[],
    rows: FormattedMedicationRequest[],
    emptyMessageKey: string,
    dataTestId: string,
  ) => {
    const expandable = getExpandableProps(rows, columns.length);
    return (
      <ExpandableDataTable
        key={expandable.key}
        {...expandable.props}
        {...toTableColumnProps(columns)}
        ariaLabel={t('MEDICATIONS_TABLE_ARIA_LABEL')}
        rows={rows}
        loading={isLoading}
        errorStateMessage={error?.message}
        emptyStateMessage={t(emptyMessageKey)}
        renderCell={renderCell}
        className={styles.medicationsTableBody}
        dataTestId={dataTestId}
      />
    );
  };

  const renderAllMedications = () => {
    const hasNoMedications =
      processedAllMedications.length === 0 || emptyEncounterFilter;

    if (hasNoMedications) {
      return renderFlatTable(
        allColumns,
        [],
        'NO_MEDICATION_HISTORY',
        'medications-all-table',
      );
    }

    return (
      <Accordion align="start">
        {processedAllMedications.map(({ groupKey, medications }) => {
          const expandable = getExpandableProps(medications, allColumns.length);
          return (
            <AccordionItem
              title={groupKey}
              key={groupKey}
              className={styles.customAccordianItem}
            >
              <ExpandableDataTable
                key={expandable.key}
                {...expandable.props}
                {...toTableColumnProps(allColumns)}
                ariaLabel={t('MEDICATIONS_DISPLAY_CONTROL_HEADING')}
                rows={medications}
                loading={isLoading}
                errorStateMessage={error?.message}
                emptyStateMessage={t('NO_MEDICATION_HISTORY')}
                renderCell={renderCell}
                className={classNames(
                  styles.medicationsTableBody,
                  styles.rowSeperator,
                )}
                dataTestId={`medications-table-${groupKey}`}
              />
            </AccordionItem>
          );
        })}
      </Accordion>
    );
  };

  const renderActiveScheduled = () =>
    renderFlatTable(
      activeColumns,
      emptyEncounterFilter ? [] : activeAndScheduledMedications,
      'NO_ACTIVE_MEDICATIONS',
      'medications-active-scheduled-table',
    );

  const renderMedicationsView = (tab: MedicationTab) =>
    tab === MedicationTab.ActiveScheduled
      ? renderActiveScheduled()
      : renderAllMedications();

  if (error) {
    return (
      <div data-testid="medications-table-error">
        <p className={styles.medicationTableEmpty}>
          {t('MEDICATIONS_ERROR_FETCHING')}
        </p>
      </div>
    );
  }

  return (
    <div
      id="medications-table"
      data-testid="medications-table"
      className={styles.medicationsTableWrapper}
    >
      {tabs.length === 1 ? (
        renderMedicationsView(tabs[0])
      ) : (
        <Tabs
          selectedIndex={selectedIndex}
          onChange={(state) => handleTabChange(state.selectedIndex)}
        >
          <TabList
            aria-label={t('MEDICATIONS_TAB_LIST_ARIA_LABEL')}
            className={styles.medicationTabList}
          >
            {tabs.map((tab, index) => (
              <Tab key={tab} tabIndex={index}>
                {t(TAB_LABEL_KEYS[tab])}
              </Tab>
            ))}
          </TabList>
          <TabPanels>
            {tabs.map((tab) => (
              <TabPanel key={tab} className={styles.medicationTabs}>
                {renderMedicationsView(tab)}
              </TabPanel>
            ))}
          </TabPanels>
        </Tabs>
      )}
    </div>
  );
};

export default MedicationsTable;
