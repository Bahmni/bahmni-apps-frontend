/** The single explanation shown for a disabled Admit button (FR-ADMIT-035). */
export type AdmitDisabledReason =
  | 'missingPrivileges'
  | 'pendingAssignment'
  | 'noBedSelected'
  | null;

/** What the host decided about Admit; the widget only shows it (the rules stay in the host). */
export interface AdtActionControls {
  enabled: boolean;
  reason: AdmitDisabledReason;
  /** The separate "could not check the visit" message with Retry (FR-ADMIT-006). */
  showVisitCheckError: boolean;
}

/** What the host passes for Transfer and Discharge; without it the button is rendered disabled. */
export interface AdtActionSlot {
  onClick: () => void;
  enabled: boolean;
  reasonId?: string;
  /** The clicked sibling shows its own loading state while its chain runs (FR-XFER-012, FR-DISCH-011). */
  isPending?: boolean;
}
