/** Key of every ADT mutation (admit, retry, and spec 007's transfer and discharge): `adtPending` counts them all. */
export const ADT_MUTATION_KEY = ['inpatient', 'adt'] as const;

/** Success and info notifications of the ADT chains disappear after this many milliseconds (legacy 4 s). */
export const NOTIFICATION_TIMEOUT_MS = 4000;

/**
 * Stable DOM ids of the ADT dialogs and notes (Playwright, R-15); `data-testid` is `adtTestId(id)`. The ids of the
 * buttons and the pending banner live with their widgets in `@bahmni/widgets`.
 */
export const ADT_IDS = {
  summaryDialog: 'admit-summary-dialog',
  visitChangeDialog: 'visit-change-dialog',
  notes: 'adt-notes',
} as const;

/** `data-testid` value of an ADT control: `<id>-test-id`. */
export const adtTestId = (id: string): string => `${id}-test-id`;

/** Name of the encounter type of an admission in the server's encounter configuration (case-sensitive). */
export const ADMISSION_ENCOUNTER_TYPE = 'ADMISSION';

/** The concept representation asked for the ADT notes concept (FR-ADMIT-011). */
export const ADT_NOTES_CONCEPT_VIEW = 'custom:(uuid,name,datatype)';

/** Title key of each kind of admission notification. */
export const ADMIT_TITLE_KEYS = {
  error: 'INPATIENT_ADMIT_NOTIFICATION_ERROR_TITLE',
  info: 'INPATIENT_ADMIT_NOTIFICATION_INFO_TITLE',
  success: 'INPATIENT_ADMIT_NOTIFICATION_SUCCESS_TITLE',
  warning: 'INPATIENT_ADMIT_NOTIFICATION_WARNING_TITLE',
} as const;

/** Title key of every admission error notification. */
export const ADMIT_ERROR_TITLE_KEY = ADMIT_TITLE_KEYS.error;

/** The note of the Admit Summary dialog for a patient who was discharged or is already admitted (FR-ADMIT-037). */
export const ADMIT_READMISSION_KEYS = {
  discharged: 'INPATIENT_ADMIT_DISCHARGED_NOTE',
  alreadyAdmitted: 'INPATIENT_ADMIT_ALREADY_ADMITTED_NOTE',
} as const;

/** `data-testid` of the ADT action row container. */
export const ADT_ACTIONS_TEST_ID = 'adt-actions-test-id';

/** Dialogs are portalled into the layout's main area so they stack with the app (design-system `Modal`). */
export const DIALOG_PORTAL_ID = 'main-display-area';

/** Message key of every config-error code of an admission (FR-ADMIT-008, FR-ADMIT-012 step 2). */
export const ADMIT_CONFIG_ERROR_KEYS = {
  DEFAULT_VISIT_TYPE_NOT_FOUND: 'MESSAGE_DEFAULT_VISIT_TYPE_NOT_FOUND_KEY',
  DEFAULT_VISIT_TYPE_INVALID: 'MESSAGE_DEFAULT_VISIT_TYPE_INVALID_KEY',
  ENCOUNTER_TYPE_MISSING: 'INPATIENT_ADMIT_ENCOUNTER_TYPE_MISSING',
  VISIT_TYPE_UNKNOWN: 'INPATIENT_ADMIT_VISIT_TYPE_UNKNOWN',
} as const;

/** The primary button of a Carbon dialog footer (the close button also carries `cds--btn--primary`, so the footer scopes it). */
export const DIALOG_PRIMARY_BUTTON_SELECTOR =
  '.cds--modal-footer .cds--btn--primary';
