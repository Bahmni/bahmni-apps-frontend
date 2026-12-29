import { OPENMRS_REST_V1 } from '../constants/app';

// The trailing slash of the list URL is kept as observed LIVE.
export const ADMISSION_LOCATION_LIST_URL = `${OPENMRS_REST_V1}/admissionLocation/`;
export const admissionLocationUrl = (wardUuid: string) =>
  `${OPENMRS_REST_V1}/admissionLocation/${encodeURIComponent(wardUuid)}`;
