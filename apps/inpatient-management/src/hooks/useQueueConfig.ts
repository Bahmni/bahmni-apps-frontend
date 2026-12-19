import { useQuery } from '@tanstack/react-query';
import { parseQueueEntries } from '../domain/queueDefinitions';
import { inpatientKeys } from '../services/queryKeys';
import { getQueueExtensions } from '../services/queueConfig';

/**
 * The queue definitions of `ipd/extension.json`. Fetched once per page mount (`refetchOnMount: 'always'`, the page is
 * the only observer) and never polled (FR-QUEUE-001).
 */
export const useQueueConfig = () =>
  useQuery({
    queryKey: inpatientKeys.queueConfig(),
    queryFn: getQueueExtensions,
    select: parseQueueEntries,
    refetchOnMount: 'always',
  });
