import { DataTable, StatusTag } from '@bahmni/design-system';
import {
  shouldEnableEncounterFilter,
  useTranslation,
  getTasks,
  formatDateTime,
  camelToScreamingSnakeCase,
  useSubscribeConsultationSaved,
} from '@bahmni/services';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Task } from 'fhir/r4';
import React, { useMemo, useCallback, useEffect } from 'react';
import { usePatientUUID } from '../hooks/usePatientUUID';
import { WidgetProps } from '../registry';
import TaskActions from './actions/TaskActions';
import { TaskViewModel, TaskListConfig } from './models';
import styles from './TaskList.module.scss';
import TaskViewResults from './views/TaskViewResults';

interface TaskListProps extends WidgetProps {
  orderReference?: string;
  showEmptyStateMessage?: boolean;
  disableTaskActions?: boolean;
  onTasksLoaded?: (hasTasks: boolean) => void;
}

const mapTaskToViewModel = (
  task: Task,
  t: (key: string) => string,
): TaskViewModel => {
  return {
    id: task.id ?? '',
    name: task.description ?? task.code?.text ?? '',
    code: task.code?.coding?.[0]?.code ?? task.code?.text ?? '',
    status: task.status,
    completedBy: task.owner?.display,
    completedOn: task.executionPeriod?.end
      ? formatDateTime(task.executionPeriod.end, t, true).formattedResult
      : '-',
    partOf:
      task.partOf
        ?.map((ref) => ref.reference)
        .filter((ref): ref is string => !!ref) ?? [],
    fhirResource: task,
  };
};

const fetchAndTransformTasks = async (
  t: (key: string) => string,
  patientUuid?: string,
  orderReference?: string,
  encounterUuids?: string[],
): Promise<TaskViewModel[]> => {
  const data = await getTasks(patientUuid, orderReference, encounterUuids);

  if (!data?.entry || data.entry.length === 0) {
    return [];
  }

  return data.entry.map((entry) =>
    mapTaskToViewModel(entry.resource as Task, t),
  );
};

const identifyLeafTasks = (allTasks: TaskViewModel[]): Set<string> => {
  const allTaskIds = new Set(allTasks.map((t) => t.id));
  const parentTaskIds = new Set<string>();

  // Collect all task IDs that appear in partOf arrays (these are parents)
  allTasks.forEach((task) => {
    task.partOf?.forEach((parentRef) => {
      const parentId = parentRef.split('/').pop();
      if (parentId && allTaskIds.has(parentId)) {
        parentTaskIds.add(parentId);
      }
    });
  });

  // Leaf tasks are those NOT in the parent set
  const leafTaskIds = new Set<string>();
  allTasks.forEach((task) => {
    if (!parentTaskIds.has(task.id)) {
      leafTaskIds.add(task.id);
    }
  });

  return leafTaskIds;
};

const getStatusDotClassName = (status: string): string => {
  const statusMap: Record<string, string> = {
    completed: styles.completedStatus,
    'in-progress': styles.activeStatus,
    requested: styles.scheduledStatus,
    cancelled: styles.cancelledStatus,
    failed: styles.stoppedStatus,
  };
  return statusMap[status] || styles.defaultStatus;
};

const getTaskStatusKey = (status: string): string => {
  if (!status) return 'TASK_STATUS_UNKNOWN';
  return `TASK_STATUS_${camelToScreamingSnakeCase(status)}`;
};

const TaskList: React.FC<TaskListProps> = ({
  config,
  episodeOfCareUuids,
  encounterUuids,
  orderReference,
  showEmptyStateMessage = true,
  disableTaskActions = false,
  onTasksLoaded,
}) => {
  const { t } = useTranslation();
  const patientUuid = usePatientUUID();
  const queryClient = useQueryClient();

  const taskListConfig = config as TaskListConfig | undefined;
  const showOnlyLeafTasks = taskListConfig?.showOnlyLeafTasks ?? false;
  const taskTypes = taskListConfig?.taskTypes;

  const emptyEncounterFilter = shouldEnableEncounterFilter(
    episodeOfCareUuids,
    encounterUuids,
  );

  const { data, isLoading, isFetched, error, refetch } = useQuery({
    queryKey: ['tasks', patientUuid, orderReference, encounterUuids],
    queryFn: () =>
      fetchAndTransformTasks(
        t,
        patientUuid ?? '',
        orderReference,
        orderReference ? undefined : encounterUuids,
      ),
    enabled:
      !!patientUuid &&
      !emptyEncounterFilter &&
      (!!orderReference || (encounterUuids?.length ?? 0) > 0),
  });

  useSubscribeConsultationSaved(
    (payload) => {
      if (payload.patientUUID !== patientUuid) return;
      if (
        !orderReference ||
        payload.updatedResources.observationFormsWithBasedOn === orderReference
      ) {
        refetch();
        queryClient.removeQueries({
          queryKey: orderReference
            ? ['observationsByServiceRequest', orderReference]
            : ['observationsByEncounters'],
        });
      }
    },
    [patientUuid, refetch, orderReference],
  );

  const filteredTasks = useMemo(() => {
    if (!data || data.length === 0) {
      return [];
    }

    let tasks = data;

    if (taskTypes && taskTypes.length > 0) {
      tasks = tasks.filter((task) => taskTypes.includes(task.code));
    }

    if (showOnlyLeafTasks) {
      const leafTaskIds = identifyLeafTasks(tasks);
      tasks = tasks.filter((task) => leafTaskIds.has(task.id));
    }

    return tasks;
  }, [data, taskTypes, showOnlyLeafTasks]);

  useEffect(() => {
    if (!isFetched) return;
    onTasksLoaded?.(filteredTasks.length > 0);
  }, [isFetched, filteredTasks.length, onTasksLoaded]);

  const columns = useMemo(() => {
    const baseColumns = [
      { key: 'name', header: t('TASK_NAME') },
      { key: 'completedBy', header: t('TASK_COMPLETED_BY') },
      { key: 'completedOn', header: t('TASK_COMPLETED_ON') },
      { key: 'status', header: t('TASK_STATUS') },
    ];

    const hasViews = taskListConfig?.taskConfig?.some(
      (config) => config.views && config.views.length > 0,
    );

    if (hasViews) {
      baseColumns.push({ key: 'results', header: t('TASK_RESULTS') });
    }

    const hasActions = taskListConfig?.taskConfig?.some(
      (config) => config.actions && config.actions.length > 0,
    );

    if (hasActions) {
      baseColumns.push({ key: 'actions', header: t('TASK_ACTIONS') });
    }

    return baseColumns;
  }, [t, taskListConfig?.taskConfig]);

  const renderCell = useCallback(
    (task: TaskViewModel, columnKey: string) => {
      switch (columnKey) {
        case 'name':
          return task.name;
        case 'completedBy':
          return task.completedBy ?? '-';
        case 'completedOn':
          return task.completedOn ?? '-';
        case 'status':
          return (
            <StatusTag
              label={t(getTaskStatusKey(task.status))}
              dotClassName={getStatusDotClassName(task.status)}
              testId={`task-status-${task.id}`}
            />
          );
        case 'results':
          return (
            taskListConfig?.taskConfig && (
              <TaskViewResults
                task={task}
                taskConfig={taskListConfig.taskConfig}
                encounterUuids={orderReference ? undefined : encounterUuids}
              />
            )
          );
        case 'actions':
          return (
            taskListConfig?.taskConfig && (
              <TaskActions
                task={task}
                taskConfig={taskListConfig.taskConfig}
                encounterUuids={orderReference ? undefined : encounterUuids}
                disableTaskActions={disableTaskActions}
              />
            )
          );
        default:
          return null;
      }
    },
    [
      t,
      taskListConfig?.taskConfig,
      orderReference,
      encounterUuids,
      disableTaskActions,
    ],
  );

  if (emptyEncounterFilter) {
    return (
      <div className={styles.emptyState} data-testid="task-list-empty">
        {t('TASKS_NOT_FOUND')}
      </div>
    );
  }

  if (!showEmptyStateMessage && filteredTasks.length === 0 && !isLoading) {
    return null;
  }

  return (
    <div data-testid="task-list">
      <DataTable
        columns={columns}
        rows={filteredTasks}
        ariaLabel={t('FORM_FILLING_TASKS')}
        dataTestId="tasks-table"
        emptyStateMessage={
          filteredTasks.length === 0 ? t('TASKS_NOT_FOUND') : null
        }
        errorStateMessage={error ? t('TASKS_LOADING_ERROR') : null}
        loading={isLoading}
        renderCell={renderCell}
        className={styles.tasksTableBody}
      />
    </div>
  );
};

export default TaskList;
