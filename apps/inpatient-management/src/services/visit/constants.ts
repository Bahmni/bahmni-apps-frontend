import { OPENMRS_REST_V1 } from '@bahmni/services';

export const VISIT_URL = `${OPENMRS_REST_V1}/visit`;
export const VISIT_SUMMARY_URL = `${OPENMRS_REST_V1}/bahmnicore/visit/summary`;
/** Superset of both legacy representations (FR-DATA-019). */
export const ACTIVE_VISIT_REPRESENTATION =
  'custom:(uuid,startDatetime,stopDatetime,visitType,location:(uuid))';
