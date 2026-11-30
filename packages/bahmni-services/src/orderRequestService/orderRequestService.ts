import type { Bundle, ServiceRequest, Resource } from 'fhir/r4';
import { get, post } from '../api';
import {
  CREATE_SERVICE_REQUEST_URL,
  INACTIVE_SERVICE_REQUEST_STATUSES,
  LINKED_SERVICE_REQUESTS_URL,
  SERVICE_REQUEST_URL,
  SERVICE_REQUESTS_URL,
} from './constants';

/**
 * Fetches service requests from the FHIR R4 endpoint
 * @param category - Optional category UUID to filter by
 * @param patientUuid - Patient UUID to filter by
 * @param encounterUuids - Optional encounter UUIDs to filter by
 * @param numberOfVisits
 * @param revinclude - Optional _revinclude parameter for related resources
 * @returns Promise resolving to ServiceRequest Bundle
 */
export async function getServiceRequests<T extends Resource = ServiceRequest>(
  category: string,
  patientUuid: string,
  encounterUuids?: string[],
  numberOfVisits?: number,
  revinclude?: string,
): Promise<Bundle<T>> {
  let encounterUuidsString: string | undefined;

  if (encounterUuids && encounterUuids.length > 0) {
    encounterUuidsString = encounterUuids.join(',');
  }

  const bundle = await get<Bundle<T>>(
    SERVICE_REQUESTS_URL(
      category,
      patientUuid,
      encounterUuidsString,
      numberOfVisits,
      revinclude,
    ),
  );

  return bundle;
}

/**
 * Fetches a single service request by its order uuid
 */
export async function getServiceRequestById(
  orderUuid: string,
): Promise<ServiceRequest> {
  return get<ServiceRequest>(SERVICE_REQUEST_URL(orderUuid));
}

/**
 * Fetches the live orders linked to an order (retakes and additional views).
 * Excludes the order itself, cancellation records (they carry `replaces`) and
 * orders that are already cancelled or entered in error.
 */
export async function getActiveLinkedServiceRequests(
  orderUuid: string,
): Promise<ServiceRequest[]> {
  const bundle = await get<Bundle<ServiceRequest>>(
    LINKED_SERVICE_REQUESTS_URL(orderUuid),
  );
  return (bundle.entry ?? [])
    .map((entry) => entry.resource)
    .filter(
      (resource): resource is ServiceRequest =>
        resource?.resourceType === 'ServiceRequest' &&
        resource.id !== orderUuid &&
        !resource.replaces?.length &&
        !INACTIVE_SERVICE_REQUEST_STATUSES.includes(resource.status),
    );
}

/**
 * Fetches the record that cancelled an order: the ServiceRequest that replaces it. It carries the
 * cancel reason (reasonCode), the note, who cancelled it (requester) and when (authoredOn).
 * It is found through `based-on`, which matches on the previous order and so, unlike a list
 * search, does not depend on which encounter the cancellation was recorded in.
 */
export async function getCancellationRecord(
  orderUuid: string,
): Promise<ServiceRequest | undefined> {
  const bundle = await get<Bundle<ServiceRequest>>(
    LINKED_SERVICE_REQUESTS_URL(orderUuid),
  );
  return (bundle.entry ?? [])
    .map((entry) => entry.resource)
    .find(
      (resource): resource is ServiceRequest =>
        resource?.resourceType === 'ServiceRequest' &&
        !!resource.replaces?.some(
          (replaced) => replaced.reference?.split('/').pop() === orderUuid,
        ),
    );
}

/**
 * Cancels an order by posting a ServiceRequest that replaces it, carrying the
 * cancel reason and an optional note. The backend turns it into a discontinuation.
 */
export async function cancelServiceRequest(
  orderUuid: string,
  reasonConceptUuid: string,
  reasonDisplay: string,
  note?: string,
): Promise<ServiceRequest> {
  const original = await getServiceRequestById(orderUuid);
  const trimmedNote = note?.trim();
  const cancellation: ServiceRequest = {
    resourceType: 'ServiceRequest',
    status: 'active',
    intent: 'order',
    priority: original.priority,
    code: original.code,
    subject: original.subject,
    encounter: original.encounter,
    requester: original.requester,
    replaces: [
      { reference: `ServiceRequest/${orderUuid}`, type: 'ServiceRequest' },
    ],
    reasonCode: [
      {
        coding: [{ code: reasonConceptUuid, display: reasonDisplay }],
        text: reasonDisplay,
      },
    ],
    ...(trimmedNote ? { note: [{ text: trimmedNote }] } : {}),
  };
  return post<ServiceRequest>(CREATE_SERVICE_REQUEST_URL, cancellation);
}
