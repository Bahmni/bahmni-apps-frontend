import { getCancellationRecord } from '@bahmni/services';
import { useQueries } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { CancellationDetails } from '../models';
import { toCancellationDetails } from '../utils';

export const useCancellationDetails = (cancelledOrderIds: string[]) => {
  const cancellationQueries = useQueries({
    queries: cancelledOrderIds.map((orderId) => ({
      queryKey: ['cancellationRecord', orderId],
      queryFn: () => getCancellationRecord(orderId),
      staleTime: Infinity,
    })),
  });
  return useMemo(() => {
    const details = new Map<string, CancellationDetails>();
    cancelledOrderIds.forEach((orderId, index) => {
      const found = toCancellationDetails(cancellationQueries[index]?.data);
      if (found) details.set(orderId, found);
    });
    return details;
  }, [cancelledOrderIds, cancellationQueries]);
};
