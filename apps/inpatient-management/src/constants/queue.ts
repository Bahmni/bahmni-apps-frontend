/** Extension point of the queue entries in `ipd/extension.json` (FR-QUEUE-002). */
export const QUEUE_EXTENSION_POINT_ID = 'org.bahmni.patient.search';

/** The app whose `extension.json` holds the deployed queue definitions (legacy object map, unchanged: P2). */
export const QUEUE_CONFIG_APP_NAME = 'ipd';

/** sessionStorage key of the last selected queue id (non-PII, AD-02 item 3b). */
export const LAST_QUEUE_STORAGE_KEY = 'inpatient.queues.lastQueue';

/** Columns joined into the filterable `display` text when the definition has no `searchColumns`. */
export const DEFAULT_SEARCH_COLUMNS = ['identifier', 'name'];

/** The one shipped `forwardUrl` value: it means "open the patient in this app". */
export const LEGACY_PATIENT_FORWARD_URL =
  '#/bedManagement/patient/{{patientUuid}}';

export const QUEUE_PAGE_ID = 'inpatient-queues-page';
export const QUEUE_FILTER_INPUT_ID = 'queue-filter-input';
export const QUEUE_SEARCH_INPUT_ID = 'queue-search-input';

/** Test id of the tab of one queue (a Carbon `Tab` overrides its DOM id). */
export const queueTabTestId = (queueId: string): string =>
  `queue-tab-${queueId}-test-id`;

export const QUEUE_PAGE_TEST_ID = 'inpatient-queues-page-test-id';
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
