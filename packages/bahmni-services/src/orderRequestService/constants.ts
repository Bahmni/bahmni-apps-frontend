import { OPENMRS_FHIR_R4 } from '../constants/app';

// Higher count than other FHIR resources (100) because patients
// can accumulate a large volume of orders across visits.
export const SERVICE_REQUEST_COUNT = 200;

export const SERVICE_REQUESTS_URL = (
  category: string,
  patientUuid: string,
  encounterUuids?: string,
  numberOfVisits?: number,
  revinclude?: string,
) => {
  const baseUrl =
    OPENMRS_FHIR_R4 +
    `/ServiceRequest?_count=${SERVICE_REQUEST_COUNT}&_sort=-_lastUpdated`;
  let url = `${baseUrl}&category=${category}&patient=${patientUuid}`;

  if (revinclude) {
    url += `&_revinclude=${revinclude}`;
  }

  if (encounterUuids) {
    url += `&encounter=${encounterUuids}`;
  } else if (numberOfVisits) {
    url += `&numberOfVisits=${numberOfVisits}`;
  }

  return url;
};

export const SERVICE_REQUEST_URL = (orderUuid: string) =>
  `${OPENMRS_FHIR_R4}/ServiceRequest/${orderUuid}`;

export const CREATE_SERVICE_REQUEST_URL = `${OPENMRS_FHIR_R4}/ServiceRequest`;

export const LINKED_SERVICE_REQUESTS_URL = (orderUuid: string) =>
  `${OPENMRS_FHIR_R4}/ServiceRequest?based-on=${orderUuid}`;

// Statuses of orders that no longer count as live linked orders.
export const INACTIVE_SERVICE_REQUEST_STATUSES = [
  'revoked',
  'entered-in-error',
];
