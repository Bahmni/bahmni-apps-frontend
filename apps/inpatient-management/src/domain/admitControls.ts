import type { AdmitReason, AdtActionControls } from '../types/adtActions';
import type { AdtAvailability } from './adtAvailability';

export type { AdmitReason };

/** What the widget shows (`enabled`, `reason`, `showVisitCheckError`) plus whether the row is visible at all. */
export interface AdmitControlState extends AdtActionControls {
  visible: boolean;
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
