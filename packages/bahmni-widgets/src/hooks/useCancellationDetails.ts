import { getCancellationRecord } from '@bahmni/services';
import { useQueries } from '@tanstack/react-query';
import { useMemo } from 'react';
import { ServiceRequestStatus } from '../genericServiceRequest/models';
import { extractCancellationDetails } from '../utils/cancellation';
import type { CancellationDetails } from '../utils/models';

export interface OrderWithCancellationDetails {
  readonly id: string;
  readonly status: string;
  readonly cancellationDetails?: CancellationDetails;
}

/**
 * Resolves the cancellation details (reason, note, who and when) of cancelled orders.
 *
 * Details already attached to an order (read from the list bundle) are used as they are. Only a
 * revoked order that has none gets its cancellation record fetched, which covers a cancellation
 * recorded outside the list (for example, in another encounter). Fetched records are cached.
 *
 * Pass a memoised `orders` array so the result is not rebuilt on every render.
 * @param orders - The orders to resolve details for
 * @returns Map of order id to its cancellation details; orders without details are left out
 */
export const useCancellationDetails = (
  orders: OrderWithCancellationDetails[],
): Map<string, CancellationDetails> => {
  const idsToFetch = useMemo(
    () => [
      ...new Set(
        orders
          .filter(
            (order) =>
              order.status === ServiceRequestStatus.Revoked &&
              !order.cancellationDetails,
          )
          .map((order) => order.id),
      ),
    ],
    [orders],
  );

  // Selecting only the data keeps the result referentially stable between renders.
  const fetchedRecords = useQueries({
    queries: idsToFetch.map((orderId) => ({
      queryKey: ['cancellationRecord', orderId],
      // react-query does not accept undefined data, so "no record" is null.
      queryFn: async () => (await getCancellationRecord(orderId)) ?? null,
      staleTime: Infinity,
    })),
    combine: (results) => results.map((result) => result.data),
  });

  return useMemo(() => {
    const detailsByOrderId = new Map<string, CancellationDetails>();

    orders.forEach((order) => {
      if (order.cancellationDetails)
        detailsByOrderId.set(order.id, order.cancellationDetails);
    });

    idsToFetch.forEach((orderId, index) => {
      const fetched = extractCancellationDetails(
        fetchedRecords[index] ?? undefined,
      );
      if (fetched) detailsByOrderId.set(orderId, fetched);
    });

    return detailsByOrderId;
  }, [orders, idsToFetch, fetchedRecords]);
};
