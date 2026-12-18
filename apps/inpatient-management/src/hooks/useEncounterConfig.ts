import { useQuery } from '@tanstack/react-query';
import { getEncounterConfig } from '../services/encounterConfig';
import { inpatientKeys } from '../services/queryKeys';

/** The visit and encounter types of the site (default freshness: the configuration rarely changes). */
export const useEncounterConfig = () =>
  useQuery({
    queryKey: inpatientKeys.encounterConfig(),
    queryFn: getEncounterConfig,
  });
