import { getVisitTypes } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { toEncounterConfig } from '../domain/mappers/encounterConfigMapper';
import { inpatientKeys } from './queryKeys';

/** The visit and encounter types of the site (default freshness: the configuration rarely changes). */
export const useEncounterConfig = () =>
  useQuery({
    queryKey: inpatientKeys.encounterConfig(),
    queryFn: async () => toEncounterConfig(await getVisitTypes()),
  });
