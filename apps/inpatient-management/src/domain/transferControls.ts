import type { AdtAvailability } from './adtAvailability';

/** The one reason a sibling ADT button is disabled (missing privileges are shown once by Admit). */
export type SiblingDisabledReason = 'pendingMove' | 'noBedSelected' | null;

export interface SiblingControl {
  enabled: boolean;
  reason: SiblingDisabledReason;
}

export interface TransferDischargeControls {
  transfer: SiblingControl;
  discharge: SiblingControl;
}

export interface TransferDischargeControlInput {
  /** Spec 002's availability, unchanged. */
  availability: AdtAvailability;
  /** Whether the patient currently has a bed (a Transfer reason only exists then). */
  hasBed: boolean;
  /** A recorded transfer whose bed move failed (FR-XFER-018). */
  hasPendingMove: boolean;
}

/**
 * Enablement and the single visible reason of Transfer and Discharge: the availability table plus the caller-level
 * pending-move lock (FR-XFER-002, FR-XFER-018); missing server privileges are shown once by Admit.
 */
export const getTransferDischargeControlState = ({
  availability,
  hasBed,
  hasPendingMove,
}: TransferDischargeControlInput): TransferDischargeControls => {
  // FR-XFER-002: a patient with a bed whose target is missing or is their own bed gets the same "select a bed" reason.
  const needsDifferentBed =
    hasBed &&
    !availability.transfer.enabled &&
    availability.disabledReason !== 'missingServerPrivileges' &&
    availability.disabledReason !== 'pending';
  let transferReason: SiblingDisabledReason = null;
  if (hasPendingMove) {
    transferReason = 'pendingMove';
  } else if (needsDifferentBed) {
    transferReason = 'noBedSelected';
  }
  return {
    transfer: {
      enabled: !hasPendingMove && availability.transfer.enabled,
      reason: transferReason,
    },
    discharge: {
      enabled: !hasPendingMove && availability.discharge.enabled,
      reason: hasPendingMove ? 'pendingMove' : null,
    },
  };
};
