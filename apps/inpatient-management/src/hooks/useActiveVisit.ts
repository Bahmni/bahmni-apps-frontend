import { useQuery } from '@tanstack/react-query';
import { pickAdtVisit } from '../domain/visit';
import { inpatientKeys } from '../services/queryKeys';
import { getActiveVisits, getVisitSummary } from '../services/visit';
import { useVisitLocation } from './useVisitLocation';

/**
 * The visit summary an ADT action works on: the last open visit at the login visit location (the last open visit
 * overall when that location cannot be resolved), or `null`. Always refetched: clinical decisions rest on it
 * (FR-DATA-021). Waits for the visit location to settle before choosing the visit.
 */
export const useActiveVisit = (patientUuid: string | undefined) => {
  const visitLocation = useVisitLocation();
  const visitLocationUuid = visitLocation.data?.uuid;
  return useQuery({
    // The visit location is not part of the key: the query waits for it to settle and it never changes in a session.
    queryKey: inpatientKeys.visit(patientUuid ?? ''),
    queryFn: async () => {
      const visits = await getActiveVisits(patientUuid as string);
      const visit = pickAdtVisit(visits, visitLocationUuid);
      return visit ? getVisitSummary(visit.uuid) : null;
    },
    enabled: !!patientUuid && !visitLocation.isPending,
    staleTime: 0,
    refetchOnMount: 'always',
  });
};
