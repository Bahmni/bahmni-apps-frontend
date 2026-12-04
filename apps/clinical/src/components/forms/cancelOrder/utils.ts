import { getActiveLinkedServiceRequests, getTasks } from '@bahmni/services';
import { INITIATED_TASK_STATUSES } from '../../../constants/app';

export interface CancelOrderWarnings {
  hasLinkedOrders: boolean;
  hasTaskInitiated: boolean;
}

export async function getCancelOrderWarnings(
  orderUuid: string,
): Promise<CancelOrderWarnings> {
  const [linkedOrders, tasks] = await Promise.all([
    getActiveLinkedServiceRequests(orderUuid),
    getTasks(undefined, `ServiceRequest/${orderUuid}`),
  ]);
  const hasTaskInitiated = (tasks.entry ?? []).some(
    ({ resource }) =>
      resource && INITIATED_TASK_STATUSES.includes(resource?.status),
  );
  return { hasLinkedOrders: linkedOrders.length > 0, hasTaskInitiated };
}
