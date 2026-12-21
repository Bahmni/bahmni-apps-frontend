import type { QueryClient } from '@tanstack/react-query';
import { getEncounterConfig } from '../services/encounterConfig';
import type { EncounterConfig } from '../services/encounterConfig/models';
import { inpatientKeys } from '../services/queryKeys';

/** The encounter configuration, from the cache when it is there and waiting for the request when it is not. */
export const loadEncounterConfig = (
  queryClient: QueryClient,
): Promise<EncounterConfig> =>
  queryClient.fetchQuery({
    queryKey: inpatientKeys.encounterConfig(),
    queryFn: getEncounterConfig,
  });
