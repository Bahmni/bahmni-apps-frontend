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

  const fetchedRecords = useQueries({
    queries: idsToFetch.map((orderId) => ({
      queryKey: ['cancellationRecord', orderId],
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
