import { OPENMRS_REST_V1 } from '@bahmni/services';

/** Patient photo; the patient uuid is added as the `patientUuid` query parameter. */
export const PATIENT_IMAGE_URL = `${OPENMRS_REST_V1}/patientImage`;

/** Stable DOM id of the tile of one patient (Playwright). */
export const queueTileId = (patientUuid: string): string =>
  `queue-tile-${patientUuid}`;

/** Test id of the tile of one patient. */
export const queueTileTestId = (patientUuid: string): string =>
  `queue-tile-${patientUuid}-test-id`;

/** Id of the bed icon of an admitted tile. */
export const queueTileAdmittedIconId = (patientUuid: string): string =>
  `queue-tile-admitted-icon-${patientUuid}`;

export const QUEUE_TILE_LIST_TEST_ID = 'queue-tile-list-test-id';
export const QUEUE_TILE_SENTINEL_TEST_ID = 'queue-tile-sentinel-test-id';
