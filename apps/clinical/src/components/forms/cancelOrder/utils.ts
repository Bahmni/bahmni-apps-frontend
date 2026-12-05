import {
  formatDateTime,
  getActiveLinkedServiceRequests,
  getTasks,
  type ConsultationEventPayload,
  type useTranslation,
} from '@bahmni/services';
import type { MedicationRequest, ServiceRequest } from 'fhir/r4';
import { INITIATED_TASK_STATUSES } from '../../../constants/app';
import type { StopReason } from '../../../services/cancelOrderService';

type TranslateFn = ReturnType<typeof useTranslation>['t'];

export const getOrderToCancel = (
  context?: ConsultationEventPayload,
): MedicationRequest | ServiceRequest | undefined =>
  context?.action?.type === 'delete'
    ? (context.action.resources?.[0] as
        | MedicationRequest
        | ServiceRequest
        | undefined)
    : undefined;

export const resolveStopReasons = (
  conceptStopReasons: StopReason[] | undefined,
  isServiceRequest: boolean,
  configStopReasons: string[] | undefined,
): StopReason[] => {
  const reasons = conceptStopReasons ?? [];
  if (isServiceRequest || reasons.length > 0) {
    return reasons;
  }
  return (configStopReasons ?? []).map((r) => ({ uuid: r, display: r }));
};

export const buildServiceRequestDetails = (
  order: ServiceRequest,
  t: TranslateFn,
): string => {
  const orderedOn = order.occurrencePeriod?.start
    ? formatDateTime(order.occurrencePeriod.start, t, true).formattedResult
    : '';
  return [
    order.requester?.display &&
      `${t('CANCEL_ORDER_ORDERED_BY')} ${order.requester.display}`,
    orderedOn && `${t('CANCEL_ORDER_ORDERED_ON')} ${orderedOn}`,
  ]
    .filter(Boolean)
    .join(' | ');
};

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
