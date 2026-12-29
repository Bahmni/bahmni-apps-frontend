import { getOpenVisitsByPatient } from '@bahmni/services';
import { inpatientKeys } from '../constants/queryKeys';
import { toActiveVisit } from '../domain/mappers/visitMapper';
import type { ActiveVisit } from '../types/visit';

/** The open visits of a patient, normalised like the ADT chains do, in server order. */
export const fetchActiveVisits = async (
  patientUuid: string,
): Promise<ActiveVisit[]> =>
  (await getOpenVisitsByPatient(patientUuid)).map(toActiveVisit);

/**
 * The one definition of the `['inpatient','visits',patientUuid]` query (AD-04: one key, one shape): the dashboard
 * link prefetches it and the transfer and discharge chains fetch it fresh (`staleTime: 0`).
 */
export const activeVisitsQueryOptions = (patientUuid: string) => ({
  queryKey: inpatientKeys.visits(patientUuid),
  queryFn: () => fetchActiveVisits(patientUuid),
  staleTime: 0,
});
