/** Encounter type names of the ADT write calls (case-sensitive, as in the server's encounter configuration). */
export const TRANSFER_ENCOUNTER_TYPE = 'TRANSFER';
export const DISCHARGE_ENCOUNTER_TYPE = 'DISCHARGE';

/** Stable DOM ids of the transfer/discharge dialogs, reasons and pending-move banner (Playwright, R-15). The banner id is also the widget's `data-testid` prefix. */
export const TRANSFER_DISCHARGE_IDS = {
  transferDialog: 'transfer-dialog',
  dischargeDialog: 'discharge-dialog',
  pendingMoveBanner: 'pending-move-banner',
  transferReason: 'adt-transfer-reason',
  dischargeReason: 'adt-discharge-reason',
} as const;

/** The single visible reason of a disabled Transfer or Discharge button (FR-XFER-002, FR-XFER-018). */
export const SIBLING_REASON_KEYS = {
  pendingMove: 'INPATIENT_XFER_PENDING_MOVE',
  noBedSelected: 'SELECT_BED_TO_TRANSFER_MESSAGE',
} as const;

/** Title keys of the transfer notifications (FR-XFER-006, 007, 011, 019). */
export const XFER_TITLE_KEYS = {
  error: 'INPATIENT_XFER_NOTIFICATION_ERROR_TITLE',
  success: 'INPATIENT_XFER_NOTIFICATION_SUCCESS_TITLE',
  warning: 'INPATIENT_XFER_NOTIFICATION_WARNING_TITLE',
} as const;

/** Title keys of the discharge notifications (FR-DISCH-005, 007). */
export const DISCH_TITLE_KEYS = {
  error: 'INPATIENT_DISCH_NOTIFICATION_ERROR_TITLE',
  success: 'INPATIENT_DISCH_NOTIFICATION_SUCCESS_TITLE',
} as const;

/** Visually hidden live text of the Discharge button while the click-time visit check runs. */
export const DISCH_CHECKING_VISIT_KEY = 'INPATIENT_DISCH_CHECKING_VISIT';
