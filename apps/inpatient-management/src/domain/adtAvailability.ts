/**
 * ADT button availability, a pure function (FR-DATA-025). The truth table of record is spec 007 section 5.4
 * (rows T-01..T-12); in a conflict spec 007 wins.
 */
export type WardManagementMode = 'none' | 'bed' | 'patient';

export interface AdtAvailabilityInput {
  mode: WardManagementMode;
  hasPatient: boolean;
  currentBedId: number | null;
  selectedBedId: number | null;
  isEditMode: boolean;
  hasAssignBedsPrivilege: boolean;
  hasServerPrivileges: boolean;
  isVisitSettled: boolean;
  isMutationPending: boolean;
}

export type AdtDisabledReason =
  | 'missingServerPrivileges'
  | 'pending'
  | 'visitUnsettled'
  | 'noBedSelected';

export interface AdtAvailability {
  isContainerVisible: boolean;
  admit: { enabled: boolean };
  transfer: { enabled: boolean };
  discharge: { enabled: boolean };
  disabledReason: AdtDisabledReason | null;
}

const getDisabledReason = (
  input: AdtAvailabilityInput,
): AdtDisabledReason | null => {
  if (!input.hasServerPrivileges) return 'missingServerPrivileges';
  if (input.isMutationPending) return 'pending';
  if (
    input.hasPatient &&
    input.currentBedId === null &&
    input.selectedBedId !== null &&
    !input.isVisitSettled
  ) {
    return 'visitUnsettled';
  }
  if (input.hasPatient && input.selectedBedId === null) return 'noBedSelected';
  return null;
};

export const getAdtActionAvailability = (
  input: AdtAvailabilityInput,
): AdtAvailability => {
  const isContainerVisible =
    input.mode === 'patient' &&
    !input.isEditMode &&
    input.hasAssignBedsPrivilege;
  const canAct =
    isContainerVisible &&
    input.hasPatient &&
    input.hasServerPrivileges &&
    !input.isMutationPending;
  const hasBed = input.currentBedId !== null;
  const hasSelection = input.selectedBedId !== null;
  const isOnSelectedBed =
    hasSelection && input.selectedBedId === input.currentBedId;

  const availability = {
    isContainerVisible,
    admit: {
      enabled: canAct && !hasBed && hasSelection && input.isVisitSettled,
    },
    transfer: { enabled: canAct && hasBed && hasSelection && !isOnSelectedBed },
    discharge: { enabled: canAct && hasBed && isOnSelectedBed },
  };
  const somethingEnabled =
    availability.admit.enabled ||
    availability.transfer.enabled ||
    availability.discharge.enabled;

  return {
    ...availability,
    disabledReason:
      isContainerVisible && !somethingEnabled ? getDisabledReason(input) : null,
  };
};
