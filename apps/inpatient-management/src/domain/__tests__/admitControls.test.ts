import { getAdmitControlState } from '../admitControls';
import {
  getAdtActionAvailability,
  type AdtAvailabilityInput,
} from '../adtAvailability';

const input = (
  overrides: Partial<AdtAvailabilityInput> = {},
): AdtAvailabilityInput => ({
  mode: 'patient',
  hasPatient: true,
  currentBedId: null,
  selectedBedId: 8,
  isEditMode: false,
  hasAssignBedsPrivilege: true,
  hasServerPrivileges: true,
  isVisitSettled: true,
  isMutationPending: false,
  ...overrides,
});

const controls = (
  overrides: Partial<AdtAvailabilityInput> = {},
  extra: {
    hasPendingAssignment?: boolean;
    visitCheck?: 'pending' | 'error' | 'settled';
  } = {},
) =>
  getAdmitControlState({
    availability: getAdtActionAvailability(input(overrides)),
    hasPendingAssignment: extra.hasPendingAssignment ?? false,
    visitCheck: extra.visitCheck ?? 'settled',
  });

describe('getAdmitControlState', () => {
  it('BM-ADMIT-60: exactly one reason is shown, by precedence privileges, then pending assignment, then no bed', () => {
    expect(
      controls(
        { hasServerPrivileges: false, selectedBedId: null },
        { hasPendingAssignment: true },
      ).reason,
    ).toBe('missingPrivileges');
    expect(
      controls({ selectedBedId: null }, { hasPendingAssignment: true }).reason,
    ).toBe('pendingAssignment');
    expect(controls({ selectedBedId: null }).reason).toBe('noBedSelected');
  });
});
