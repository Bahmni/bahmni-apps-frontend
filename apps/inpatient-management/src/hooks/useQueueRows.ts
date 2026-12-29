import { getSqlSearchRows } from '@bahmni/services';
import { useActivePractitioner } from '@bahmni/widgets';
import { useQuery } from '@tanstack/react-query';
import { OCCUPANCY_QUERY_OPTIONS } from '../config/tanstackQuery';
import { MAX_QUERY_RETRIES } from '../constants/data';
import { inpatientKeys } from '../constants/queryKeys';
import { InpatientDataError } from '../domain/errors';
import {
  type QueueRowResponse,
  toQueueRows,
  toQueueSqlParams,
} from '../domain/mappers/queueMapper';
import { readLoginLocationUuid } from '../services/loginLocation';
import type { QueueDefinition } from '../types/queue';

/**
 * The rows of one queue tab. The login location is read inside `queryFn` (a missing cookie surfaces as
 * `locationMissing` and is not retried); the provider is the guarded app's practitioner. No polling and no focus
 * refetch: queue rows refresh on mount and when an ADT action invalidates the `queue` prefix (FR-DATA-024).
 */
export const useQueueRows = (definition: QueueDefinition | undefined) => {
  const { practitioner } = useActivePractitioner();
  return useQuery({
    queryKey: inpatientKeys.queue(definition?.id ?? ''),
    queryFn: async () => {
      const loginLocationUuid = readLoginLocationUuid();
      if (!loginLocationUuid) throw new InpatientDataError('locationMissing');
      const queue = definition as QueueDefinition;
      const rows = await getSqlSearchRows<QueueRowResponse>(
        queue.searchHandler,
        toQueueSqlParams(queue, {
          loginLocationUuid,
          providerUuid: practitioner?.uuid,
        }),
      );
      return toQueueRows(rows);
    },
    enabled: !!definition,
    retry: (failureCount, error) =>
      !(error instanceof InpatientDataError) &&
      failureCount < MAX_QUERY_RETRIES,
    ...OCCUPANCY_QUERY_OPTIONS,
    // Set here, not left to the app client: a queue refreshes on mount and selection only (DEF-QUEUE-03, BM-QUEUE-46); no `refetchInterval` is ever set.
    refetchOnWindowFocus: false,
  });
};
