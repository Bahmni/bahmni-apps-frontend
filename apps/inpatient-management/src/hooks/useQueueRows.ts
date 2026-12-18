import { useActivePractitioner } from '@bahmni/widgets';
import { useQuery } from '@tanstack/react-query';
import { OCCUPANCY_QUERY_OPTIONS } from '../config/tanstackQuery';
import { MAX_QUERY_RETRIES } from '../constants/data';
import { InpatientDataError } from '../domain/errors';
import { inpatientKeys } from '../services/queryKeys';
import { getQueueRows, type QueueDefinition } from '../services/queue';
import { readLoginLocationUuid } from './loginLocation';

/**
 * The rows of one queue tab. The login location is read inside `queryFn` (a missing cookie surfaces as
 * `locationMissing` and is not retried); the provider is the guarded app's practitioner. No polling and no focus
 * refetch: queue rows refresh on mount and when an ADT action invalidates the `queue` prefix (FR-DATA-024).
 */
export const useQueueRows = (definition: QueueDefinition | undefined) => {
  const { practitioner } = useActivePractitioner();
  return useQuery({
    queryKey: inpatientKeys.queue(definition?.id ?? ''),
    queryFn: () => {
      const loginLocationUuid = readLoginLocationUuid();
      if (!loginLocationUuid) throw new InpatientDataError('locationMissing');
      return getQueueRows(definition as QueueDefinition, {
        loginLocationUuid,
        providerUuid: practitioner?.uuid,
      });
    },
    enabled: !!definition,
    retry: (failureCount, error) =>
      !(error instanceof InpatientDataError) &&
      failureCount < MAX_QUERY_RETRIES,
    ...OCCUPANCY_QUERY_OPTIONS,
  });
};
