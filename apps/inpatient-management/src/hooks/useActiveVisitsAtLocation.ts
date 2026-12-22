import { getOpenVisitsByPatient } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { toActiveVisit } from '../domain/mappers/visitMapper';
import { pickVisitAtLocation } from '../domain/visit';
import type { ActiveVisit } from '../types/visit';
import { inpatientKeys } from './queryKeys';
import { useVisitLocation } from './useVisitLocation';

/** The visit the dashboard link opens: `''` when the patient has no open visit at the login visit location. */
export interface VisitLookupResult {
  visitUuid: string;
}

/** The open visits of a patient, normalised like the ADT chains do, in server order. */
export const fetchActiveVisits = async (
  patientUuid: string,
): Promise<ActiveVisit[]> =>
  (await getOpenVisitsByPatient(patientUuid)).map(toActiveVisit);

/** The query definition 009 uses for `['inpatient','visits',patientUuid]` (the ADT chains still inline their own copy; a later spec can adopt this one). */
export const activeVisitsQueryOptions = (patientUuid: string) => ({
  queryKey: inpatientKeys.visits(patientUuid),
  queryFn: () => fetchActiveVisits(patientUuid),
  staleTime: 0,
});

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
