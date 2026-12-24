import { getFormattedPatientById } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { inpatientKeys } from '../constants/queryKeys';

/** Name, identifier, gender and birth date of a patient (shared FHIR patient service); disabled without a uuid. */
export const usePatientDemographics = (patientUuid: string | undefined) =>
  useQuery({
    queryKey: inpatientKeys.patient(patientUuid ?? ''),
    queryFn: () => getFormattedPatientById(patientUuid as string),
    enabled: !!patientUuid,
  });
