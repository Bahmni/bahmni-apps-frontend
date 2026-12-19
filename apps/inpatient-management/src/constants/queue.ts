import { OPENMRS_REST_V1 } from '@bahmni/services';

/** Extension point of the queue entries in `ipd/extension.json` (FR-QUEUE-002). */
export const QUEUE_EXTENSION_POINT_ID = 'org.bahmni.patient.search';

/** The deployed queue definitions (legacy object map, unchanged: P2). */
export const QUEUE_CONFIG_URL =
  '/bahmni_config/openmrs/apps/ipd/extension.json';

/** Dedicated lucene patient search of the "All" tab (FR-QUEUE-021). */
export const LUCENE_SEARCH_URL = `${OPENMRS_REST_V1}/bahmni/search/patient/lucene`;

/** Patient photo; the patient uuid is added as the `patientUuid` query parameter. */
export const PATIENT_IMAGE_URL = `${OPENMRS_REST_V1}/patientImage`;

/** sessionStorage key of the last selected queue id (non-PII, AD-02 item 3b). */
export const LAST_QUEUE_STORAGE_KEY = 'inpatient.queues.lastQueue';

/** Columns joined into the filterable `display` text when the definition has no `searchColumns`. */
export const DEFAULT_SEARCH_COLUMNS = ['identifier', 'name'];

/** The one shipped `forwardUrl` value: it means "open the patient in this app". */
export const LEGACY_PATIENT_FORWARD_URL =
  '#/bedManagement/patient/{{patientUuid}}';

/** Legacy tile base size in px for the windowing formula (FR-QUEUE-019). */
export const TILE_BASE_SIZE = 100;

export const QUEUE_PAGE_ID = 'inpatient-queues-page';
export const QUEUE_FILTER_INPUT_ID = 'queue-filter-input';
export const QUEUE_SEARCH_INPUT_ID = 'queue-search-input';

/** Test id of the tab of one queue (a Carbon `Tab` overrides its DOM id). */
export const queueTabTestId = (queueId: string): string =>
  `queue-tab-${queueId}-test-id`;

/** Stable DOM id of the tile of one patient (Playwright). */
export const queueTileId = (patientUuid: string): string =>
  `queue-tile-${patientUuid}`;

/** Test id of the tile of one patient. */
export const queueTileTestId = (patientUuid: string): string =>
  `queue-tile-${patientUuid}-test-id`;

/** Id of the bed icon of an admitted tile. */
export const queueTileAdmittedIconId = (patientUuid: string): string =>
  `queue-tile-admitted-icon-${patientUuid}`;

export const QUEUE_PAGE_TEST_ID = 'inpatient-queues-page-test-id';
export const QUEUE_TILE_LIST_TEST_ID = 'queue-tile-list-test-id';
export const QUEUE_TILE_SENTINEL_TEST_ID = 'queue-tile-sentinel-test-id';
export const QUEUE_CONFIG_ERROR_TEST_ID = 'queue-config-error-test-id';
export const QUEUE_NONE_AVAILABLE_TEST_ID = 'queue-none-available-test-id';
export const QUEUE_LOAD_ERROR_TEST_ID = 'queue-load-error-test-id';
export const QUEUE_LOADING_TEST_ID = 'queue-loading-test-id';

/** Placeholder tiles shown while the first request of a queue is in flight. */
export const QUEUE_SKELETON_KEYS = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
] as const;
export const QUEUE_CONFIG_LOADING_TEST_ID = 'queue-config-loading-test-id';
