import { getVisitTypes } from '@bahmni/services';
import type { QueryClient } from '@tanstack/react-query';
import { toEncounterConfig } from '../domain/mappers/encounterConfigMapper';
import type { EncounterConfig } from '../types/encounterConfig';
import { inpatientKeys } from './queryKeys';

/** The encounter configuration, from the cache when it is there and waiting for the request when it is not. */
export const loadEncounterConfig = (
  queryClient: QueryClient,
): Promise<EncounterConfig> =>
  queryClient.fetchQuery({
    queryKey: inpatientKeys.encounterConfig(),
    queryFn: async () => toEncounterConfig(await getVisitTypes()),
  });
