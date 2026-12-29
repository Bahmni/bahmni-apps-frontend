import { useQuery } from '@tanstack/react-query';
import { pickVisitAtLocation } from '../domain/visit';
import { activeVisitsQueryOptions } from '../services/activeVisitsQuery';
import type { ActiveVisit } from '../types/visit';
import { useVisitLocation } from './useVisitLocation';

/** The visit the dashboard link opens: `''` when the patient has no open visit at the login visit location. */
export interface VisitLookupResult {
  visitUuid: string;
}

/**
 * The patient's FIRST open visit at the visit location (spec 009 FR-LINK-002/003). It reads the cache entry the ADT
 * chains already use - same key, same request, same normalisation - so the entry keeps one shape and an ADT action
 * refreshes it; the pick is derived, never fetched again.
 */
export const useActiveVisitsAtLocation = (patientUuid: string | undefined) => {
  const visitLocation = useVisitLocation();
  const visitLocationUuid = visitLocation.data?.uuid;

  return useQuery({
    ...activeVisitsQueryOptions(patientUuid ?? ''),
    select: (visits: ActiveVisit[]): VisitLookupResult => ({
      visitUuid: pickVisitAtLocation(visits, visitLocationUuid)?.uuid ?? '',
    }),
    enabled: !!patientUuid && visitLocation.isSuccess,
  });
};
