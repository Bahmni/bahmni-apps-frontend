import {
  createBundleEntry,
  get,
  getActiveLinkedServiceRequests,
  getServiceRequestById,
  getTasks,
  OPENMRS_FHIR_R4,
} from '@bahmni/services';
import type { Bundle, BundleEntry, ServiceRequest, ValueSet } from 'fhir/r4';
import type { EncounterContext } from '../components/forms/models';
import {
  INITIATED_TASK_STATUSES,
  STOP_REASON_VALUESET_EXPAND_URL,
} from '../constants/app';
import { useCancelOrderStore } from '../stores/cancelOrderStore';
import {
  createEncounterReferenceFromString,
  createPractitionerReference,
} from '../utils/fhir/referenceCreator';

export interface StopReason {
  uuid: string;
  display: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchStopReasons(
  conceptSetUuidOrTitle: string,
): Promise<StopReason[]> {
  try {
    let valueSetId: string | undefined;

    if (UUID_REGEX.test(conceptSetUuidOrTitle)) {
      valueSetId = conceptSetUuidOrTitle;
    } else {
      const url = `${OPENMRS_FHIR_R4}/ValueSet?title=${encodeURIComponent(conceptSetUuidOrTitle)}`;
      const searchBundle = await get<Bundle>(url);
      const valueSetEntry = searchBundle.entry?.[0]?.resource as
        | ValueSet
        | undefined;
      valueSetId = valueSetEntry?.id;
    }

    if (!valueSetId) return [];
    const expanded = await get<ValueSet>(
      STOP_REASON_VALUESET_EXPAND_URL(valueSetId),
    );
    const contains = expanded.expansion?.contains ?? [];
    return contains.map((c) => ({
      uuid: c.code ?? '',
      display: c.display ?? '',
    }));
  } catch {
    return [];
  }
}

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

export const CANCEL_ORDER_ERROR_KEYS = {
  ALREADY_COMPLETED: 'CANCEL_ORDER_ALREADY_COMPLETED_ERROR',
  ALREADY_CANCELLED: 'CANCEL_ORDER_ALREADY_CANCELLED_ERROR',
  GENERIC: 'CANCEL_ORDER_ERROR',
} as const;

// Prefixes the backend puts at the start of its rejection message.
const COMPLETED_MARKERS = [
  'CANCEL_ALL_TASKS_COMPLETED',
  'CANCEL_REPORT_SUBMITTED',
];
const CANCELLED_MARKER = 'ORDER_CANCELLED';

const errorText = (error: unknown): string => {
  const err = error as {
    message?: string;
    cause?: { response?: { data?: unknown } };
    response?: { data?: unknown };
  };
  const data = err?.cause?.response?.data ?? err?.response?.data;
  const body =
    typeof data === 'string' ? data : data ? JSON.stringify(data) : '';
  return `${body} ${err?.message ?? ''}`;
};

export const toCancelOrderError = (error: unknown): Error => {
  const text = errorText(error);
  if (COMPLETED_MARKERS.some((marker) => text.includes(marker))) {
    return new Error(CANCEL_ORDER_ERROR_KEYS.ALREADY_COMPLETED, {
      cause: error,
    });
  }
  if (text.includes(CANCELLED_MARKER)) {
    return new Error(CANCEL_ORDER_ERROR_KEYS.ALREADY_CANCELLED, {
      cause: error,
    });
  }
  return new Error(CANCEL_ORDER_ERROR_KEYS.GENERIC, { cause: error });
};

export async function prepareCancelOrder(): Promise<void> {
  const { orderToCancel, setFullOrder } = useCancelOrderStore.getState();
  setFullOrder(null);
  if (orderToCancel?.resourceType !== 'ServiceRequest') return;
  if (!orderToCancel.id) return;
  try {
    setFullOrder(await getServiceRequestById(orderToCancel.id));
  } catch (error) {
    throw toCancelOrderError(error);
  }
}

export function createCancelOrderEntry(ctx: EncounterContext): BundleEntry[] {
  const { orderToCancel, fullOrder, stopReason, note } =
    useCancelOrderStore.getState();
  if (
    orderToCancel?.resourceType !== 'ServiceRequest' ||
    !orderToCancel.id ||
    !stopReason
  ) {
    return [];
  }
  if (fullOrder?.id !== orderToCancel.id) {
    throw new Error(CANCEL_ORDER_ERROR_KEYS.GENERIC);
  }

  const original = fullOrder;
  const trimmedNote = note?.trim();
  const cancellation: ServiceRequest = {
    resourceType: 'ServiceRequest',
    status: 'active',
    intent: 'order',
    priority: original.priority,
    code: original.code,
    subject: original.subject,
    encounter: createEncounterReferenceFromString(ctx.encounterReference),
    requester: createPractitionerReference(ctx.practitionerUUID),
    replaces: [
      { reference: `ServiceRequest/${original.id}`, type: 'ServiceRequest' },
    ],
    reasonCode: [
      {
        coding: [{ code: stopReason.uuid, display: stopReason.display }],
        text: stopReason.display,
      },
    ],
    ...(trimmedNote ? { note: [{ text: trimmedNote }] } : {}),
  };

  return [
    createBundleEntry(`urn:uuid:cancel-${original.id}`, cancellation, 'POST'),
  ];
}
