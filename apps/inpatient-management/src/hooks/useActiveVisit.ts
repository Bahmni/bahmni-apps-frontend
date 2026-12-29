import { getOpenVisitsByPatient, getVisitSummary } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { inpatientKeys } from '../constants/queryKeys';
import { toActiveVisit, toVisitSummary } from '../domain/mappers/visitMapper';
import { pickAdtVisit } from '../domain/visit';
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
      const visits = (await getOpenVisitsByPatient(patientUuid as string)).map(
        toActiveVisit,
      );
      const visit = pickAdtVisit(visits, visitLocationUuid);
      return visit
        ? toVisitSummary(await getVisitSummary(visit.uuid), visit.uuid)
        : null;
    },
    enabled: !!patientUuid && !visitLocation.isPending,
    staleTime: 0,
    refetchOnMount: 'always',
  });
};
