import { useQuery } from '@tanstack/react-query';
import { OCCUPANCY_POLLING_OPTIONS } from '../constants/data';
import { getBedByPatient } from '../services/bed';
import { inpatientKeys } from '../services/queryKeys';

/** The bed of a patient (of one visit when given), or `null`; disabled until the patient is known. */
export const usePatientBed = (
  patientUuid: string | undefined,
  visitUuid?: string,
) =>
  useQuery({
    queryKey: inpatientKeys.patientBed(patientUuid ?? '', visitUuid),
    queryFn: () => getBedByPatient(patientUuid as string, visitUuid),
    enabled: !!patientUuid,
    ...OCCUPANCY_POLLING_OPTIONS,
  });
