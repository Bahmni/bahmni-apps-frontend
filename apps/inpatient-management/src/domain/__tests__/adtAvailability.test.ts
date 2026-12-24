import {
  type AdtAvailabilityInput,
  getAdtActionAvailability,
} from '../adtAvailability';

const input = (
  overrides: Partial<AdtAvailabilityInput> = {},
): AdtAvailabilityInput => ({
  mode: 'patient',
  hasPatient: true,
  currentBedId: null,
  selectedBedId: null,
  isEditMode: false,
  hasAssignBedsPrivilege: true,
  hasServerPrivileges: true,
  isVisitSettled: true,
  isMutationPending: false,
  ...overrides,
});

const enabledActions = (overrides: Partial<AdtAvailabilityInput>) => {
  const result = getAdtActionAvailability(input(overrides));
  return {
    visible: result.isContainerVisible,
    admit: result.admit.enabled,
    transfer: result.transfer.enabled,
    discharge: result.discharge.enabled,
    reason: result.disabledReason,
  };
};

describe('getAdtActionAvailability (spec 007 section 5.4)', () => {
  it.each([
    [
      'T-01 bed mode hides the container',
      { mode: 'bed' as const },
      false,
      null,
    ],
    [
      'T-01 none mode hides the container',
      { mode: 'none' as const },
      false,
      null,
    ],
    [
      'T-02 no Assign Beds privilege hides it',
      { hasAssignBedsPrivilege: false },
      false,
      null,
    ],
    ['edit mode hides it', { isEditMode: true }, false, null],
  ])('BM-DATA-41: %s', (_name, overrides, visible, reason) => {
    expect(enabledActions(overrides)).toEqual({
      visible,
      admit: false,
      transfer: false,
      discharge: false,
      reason,
    });
  });

  it.each([
    [
      'T-03 without server privileges all are disabled',
      { hasServerPrivileges: false, selectedBedId: 9 },
      [false, false, false],
      'missingServerPrivileges',
    ],
    [
      'T-04 no patient in patient mode: all disabled, no reason',
      { hasPatient: false, selectedBedId: 9 },
      [false, false, false],
      null,
    ],
    [
      'DEF-DATA-20 / BM-DATA-42 T-05 no bed and no selection: admit is disabled up front, no bed selected',
      {},
      [false, false, false],
      'noBedSelected',
    ],
    [
      'T-06 no bed and a bed selected: admit only',
      { selectedBedId: 9 },
      [true, false, false],
      null,
    ],
    [
      'T-07 unsettled visit: admit disabled',
      { selectedBedId: 9, isVisitSettled: false },
      [false, false, false],
      'visitUnsettled',
    ],
    [
      'DEF-DATA-20 / BM-DATA-42 T-08 a bed and no selection: transfer is disabled up front (no click-time failure), no bed selected',
      { currentBedId: 5 },
      [false, false, false],
      'noBedSelected',
    ],
    [
      'T-09 a bed and another bed selected: transfer only',
      { currentBedId: 5, selectedBedId: 9 },
      [false, true, false],
      null,
    ],
    [
      'T-10 a bed and its own bed selected: discharge only',
      { currentBedId: 5, selectedBedId: 5 },
      [false, false, true],
      null,
    ],
    [
      'T-11 a pending mutation disables everything',
      { currentBedId: 5, selectedBedId: 9, isMutationPending: true },
      [false, false, false],
      'pending',
    ],
  ])(
    'BM-DATA-41 / BM-DATA-50: %s',
    (_name, overrides, [admit, transfer, discharge], reason) => {
      expect(enabledActions(overrides)).toEqual({
        visible: true,
        admit,
        transfer,
        discharge,
        reason,
      });
    },
  );
});
