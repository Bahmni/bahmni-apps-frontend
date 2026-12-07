import { OPENMRS_FHIR_R4 } from '../constants/app';

export enum TaskStatus {
  InProgress = 'in-progress',
  OnHold = 'on-hold',
  Completed = 'completed',
}

export const TASKS_URL = (
  patientUuid?: string,
  basedOnReference?: string,
  encounterUuids?: string[],
) => {
  const baseUrl = OPENMRS_FHIR_R4 + `/Task?_sort=-_lastUpdated`;
  let url = baseUrl;

  if (patientUuid) {
    url += `&subject=${patientUuid}`;
  }

  if (basedOnReference) {
    url += `&based-on=${basedOnReference}`;
  }

  if (encounterUuids && encounterUuids.length > 0) {
    url += `&encounter=${encounterUuids.join(',')}`;
  }

  return url;
};
