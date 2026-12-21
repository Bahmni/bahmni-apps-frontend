/** Key of every ADT mutation (admit, retry, and spec 007's transfer and discharge): `adtPending` counts them all. */
export const ADT_MUTATION_KEY = ['inpatient', 'adt'] as const;

/** Success and info notifications of the ADT chains disappear after this many milliseconds (legacy 4 s). */
export const NOTIFICATION_TIMEOUT_MS = 4000;

/** Stable DOM ids of the ADT controls (Playwright, R-15); `data-testid` is `adtTestId(id)`. */
export const ADT_IDS = {
  admit: 'adt-admit-button',
  transfer: 'adt-transfer-button',
  discharge: 'adt-discharge-button',
  summaryDialog: 'admit-summary-dialog',
  visitChangeDialog: 'visit-change-dialog',
  notes: 'adt-notes',
  pendingBanner: 'pending-assignment-banner',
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

/** The one reason text shown while Admit is disabled (FR-ADMIT-035). */
export const ADMIT_REASON_KEYS = {
  missingPrivileges: 'INPATIENT_ADMIT_MISSING_PRIVILEGES',
  pendingAssignment: 'INPATIENT_ADMIT_PENDING_ASSIGNMENT',
  noBedSelected: 'SELECT_BED_TO_ADMIT_PATIENT_DEFAULT_MESSAGE',
} as const;

/** Legacy label keys of the Transfer and Discharge buttons next to Admit. */
export const ADT_SIBLING_LABEL_KEYS = {
  transfer: 'MOVEMENT_KEY',
  discharge: 'DISCHARGE_KEY',
} as const;

/** The note of the Admit Summary dialog for a patient who was discharged or is already admitted (FR-ADMIT-037). */
export const ADMIT_READMISSION_KEYS = {
  discharged: 'INPATIENT_ADMIT_DISCHARGED_NOTE',
  alreadyAdmitted: 'INPATIENT_ADMIT_ALREADY_ADMITTED_NOTE',
} as const;

/** Id of the single disabled-reason text that `aria-describedby` of Admit points at (FR-ADMIT-035). */
export const ADMIT_REASON_ID = 'adt-admit-reason';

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
