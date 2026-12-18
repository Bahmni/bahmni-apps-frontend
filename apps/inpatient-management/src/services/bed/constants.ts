import { OPENMRS_REST_V1 } from '@bahmni/services';

export const BEDS_URL = `${OPENMRS_REST_V1}/beds`;
export const bedUrl = (bedId: number) => `${BEDS_URL}/${bedId}`;
export const BED_DETAILS_FROM_VISIT_SEARCH = 'bedDetailsFromVisit';
