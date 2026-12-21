import type { AdtAvailability } from './adtAvailability';

/** The single explanation shown for a disabled Admit button (FR-ADMIT-035). */
export type AdmitReason =
  | 'missingPrivileges'
  | 'pendingAssignment'
  | 'noBedSelected'
  | null;

export interface AdmitControlState {
  visible: boolean;
  enabled: boolean;
  reason: AdmitReason;
  /** The separate "could not check the visit" message with Retry (FR-ADMIT-006). */
  showVisitCheckError: boolean;
}

export interface AdmitControlInput {
  /** From `getAdtActionAvailability` (spec 002), unchanged. */
  availability: AdtAvailability;
  hasPendingAssignment: boolean;
  visitCheck: 'pending' | 'error' | 'settled';
}

const getReason = ({
  availability,
  hasPendingAssignment,
}: AdmitControlInput): AdmitReason => {
  if (availability.disabledReason === 'missingServerPrivileges') {
    return 'missingPrivileges';
  }
  if (hasPendingAssignment) return 'pendingAssignment';
  return availability.disabledReason === 'noBedSelected'
    ? 'noBedSelected'
    : null;
};

/**
 * Visibility, enablement and the one reason text of Admit: the availability table plus two caller-level rules,
 * reason precedence privileges > pending assignment > no bed (FR-ADMIT-035) and the pending-assignment lock (FR-ADMIT-036).
 */
export const getAdmitControlState = (
  input: AdmitControlInput,
): AdmitControlState => {
  const { availability, hasPendingAssignment, visitCheck } = input;
  const visible = availability.isContainerVisible;
  return {
    visible,
    enabled:
      visible &&
      availability.admit.enabled &&
      !hasPendingAssignment &&
      visitCheck === 'settled',
    reason: visible ? getReason(input) : null,
    showVisitCheckError: visible && visitCheck === 'error',
  };
};
