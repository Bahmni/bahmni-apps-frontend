import { fetchAppExtensions } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { inpatientKeys } from '../constants/queryKeys';
import { QUEUE_CONFIG_APP_NAME } from '../constants/queue';
import { parseQueueEntries } from '../domain/queueDefinitions';
import { validateQueueExtensions } from '../domain/queueExtensionValidation';

/**
 * The queue definitions of `ipd/extension.json`. Fetched once per page mount (`refetchOnMount: 'always'`, the page is
 * the only observer) and never polled (FR-QUEUE-001). The raw file is validated against the queue schema in `queryFn`.
 */
export const useQueueConfig = () =>
  useQuery({
    queryKey: inpatientKeys.queueConfig(),
    queryFn: async () =>
      validateQueueExtensions(await fetchAppExtensions(QUEUE_CONFIG_APP_NAME)),
    select: parseQueueEntries,
    refetchOnMount: 'always',
  });
