import { getPriorityByOrder } from '@bahmni/services';
import type { Bundle, BundleEntry, ServiceRequest } from 'fhir/r4';

import { getCancellationDetailsByReplacedId } from '../utils/cancellation';
import { ServiceRequestStatus, ServiceRequestViewModel } from './models';

export const getStatusDotClassName = (
  status: string,
  styles: Record<string, string>,
): string => {
  switch (status) {
    case ServiceRequestStatus.Active:
      return styles.inProgressStatus;
    case ServiceRequestStatus.Completed:
      return styles.completedStatus;
    case ServiceRequestStatus.Revoked:
      return styles.revokedStatus;
    default:
      return styles.unknownStatus;
  }
};

/**
 * Priority order for service request priorities (case insensitive)
 * Index 0 = highest priority, higher index = lower priority
 * Used for sorting service requests by priority: stat → routine
 */
export const PRIORITY_ORDER = ['stat', 'routine'];

/**
 * Maps service request priority to numeric priority for sorting
 * Uses generic getPriorityByOrder function with PRIORITY_ORDER
 * @param priority - The priority of the service request
 * @returns Numeric priority (lower = higher priority)
 */
export const getServiceRequestPriority = (priority: string): number => {
  return getPriorityByOrder(priority, PRIORITY_ORDER);
};

/**
 * Sorts service requests by priority: stat → routine
 * Maintains stable sorting (preserves original order for same priority)
 * @param requests - Array of service requests to sort
 * @returns New sorted array (does not mutate original)
 */
export const sortServiceRequestsByPriority = (
  requests: ServiceRequestViewModel[],
): ServiceRequestViewModel[] => {
  return [...requests].sort((a, b) => {
    return (
      getServiceRequestPriority(a.priority) -
      getServiceRequestPriority(b.priority)
    );
  });
};

/**
 * Removes the cancellation records from the list, keeping the cancelled orders.
 * A cancellation is a record that replaces the order it cancels (it has a replaces field), so
 * dropping the replacing entries leaves each cancelled order in the list, shown as Cancelled.
 * @param requests - Array of formatted service requests
 * @returns Filtered array without the cancellation records
 */
export const filterServiceRequestReplacementEntries = (
  requests: ServiceRequestViewModel[],
): ServiceRequestViewModel[] => {
  return requests.filter((request) => !request.replaces?.length);
};

/**
 * Formats FHIR service requests into a more user-friendly format
 * @param bundle - The FHIR bundle to format
 * @returns An array of formatted service request view model objects
 */
export function mapServiceRequest(
  bundle: Bundle<ServiceRequest>,
): ServiceRequestViewModel[] {
  const orders =
    bundle.entry?.map(
      (entry: BundleEntry<ServiceRequest>) => entry.resource as ServiceRequest,
    ) ?? [];
  const cancellationDetailsByOrderId =
    getCancellationDetailsByReplacedId(orders);

  return orders.map((order: ServiceRequest) => {
    const orderedDate = order.occurrencePeriod?.start as string;

    const replaces = order.replaces
      ?.map((replace: { reference?: string }) => {
        const reference = replace.reference ?? '';
        return reference.split('/').pop() ?? '';
      })
      .filter((id: string) => id.length > 0);

    const note = order.note?.[0]?.text;
    const cancellationDetails = cancellationDetailsByOrderId.get(
      order.id as string,
    );

    return {
      id: order.id as string,
      testName: order.code!.text!,
      priority: order.priority!,
      orderedBy: order.requester!.display!,
      orderedDate: orderedDate,
      status: order.status!.toLowerCase(),
      ...(replaces && replaces.length > 0 && { replaces }),
      ...(note && { note }),
      ...(cancellationDetails && { cancellationDetails }),
      serviceRequest: order,
    };
  });
}
