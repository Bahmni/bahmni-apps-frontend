/** Stable DOM ids of the ADT controls (Playwright, R-15); `data-testid` is `adtTestId(id)`. */
export const ADT_ACTION_IDS = {
  admit: 'adt-admit-button',
  transfer: 'adt-transfer-button',
  discharge: 'adt-discharge-button',
  pendingBanner: 'pending-assignment-banner',
} as const;

/** `data-testid` value of an ADT control: `<id>-test-id`. */
export const adtTestId = (id: string): string => `${id}-test-id`;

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

/** Id of the single disabled-reason text that `aria-describedby` of Admit points at (FR-ADMIT-035). */
export const ADMIT_REASON_ID = 'adt-admit-reason';
