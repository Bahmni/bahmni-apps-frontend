import type { AdtAvailability } from '../adtAvailability';
import { getTransferDischargeControlState } from '../transferControls';

const availability = (
  overrides: Partial<AdtAvailability> = {},
): AdtAvailability => ({
  isContainerVisible: true,
  admit: { enabled: false },
  transfer: { enabled: true },
  discharge: { enabled: false },
  disabledReason: null,
  ...overrides,
});

describe('getTransferDischargeControlState', () => {
  it('BM-XFER-01, BM-XFER-03, DEF-XFER-09: the own bed disables Transfer WITH the same "select a bed" reason (FR-XFER-002)', () => {
    const ownBed = getTransferDischargeControlState({
      availability: availability({
        transfer: { enabled: false },
        discharge: { enabled: true },
      }),
      hasBed: true,
      hasPendingMove: false,
    });

    expect(ownBed.transfer).toEqual({
      enabled: false,
      reason: 'noBedSelected',
    });
    expect(ownBed.discharge).toEqual({ enabled: true, reason: null });
  });

  it('BM-XFER-02, DEF-XFER-09: Transfer is disabled with the "select a bed to transfer" reason when no different bed is selected', () => {
    const result = getTransferDischargeControlState({
      availability: availability({
        transfer: { enabled: false },
        disabledReason: 'noBedSelected',
      }),
      hasBed: true,
      hasPendingMove: false,
    });

    expect(result.transfer).toEqual({
      enabled: false,
      reason: 'noBedSelected',
    });
    expect(result.discharge).toEqual({ enabled: false, reason: null });
  });

  it('BM-XFER-29, DEF-XFER-01, FR-XFER-018: a pending move disables Transfer and Discharge and takes precedence over noBedSelected', () => {
    const result = getTransferDischargeControlState({
      availability: availability({
        transfer: { enabled: false },
        disabledReason: 'noBedSelected',
      }),
      hasBed: true,
      hasPendingMove: true,
    });

    expect(result.transfer).toEqual({ enabled: false, reason: 'pendingMove' });
    expect(result.discharge).toEqual({
      enabled: false,
      reason: 'pendingMove',
    });
  });

  it('BM-XFER-01: a patient WITHOUT a bed has no transfer reason (a bed must be admitted first)', () => {
    const noBed = getTransferDischargeControlState({
      availability: availability({
        transfer: { enabled: false },
        discharge: { enabled: false },
      }),
      hasBed: false,
      hasPendingMove: false,
    });

    expect(noBed.transfer).toEqual({ enabled: false, reason: null });
  });

  it('FR-XFER-014: missing server privileges are shown once by Admit, so neither sibling repeats a reason', () => {
    const result = getTransferDischargeControlState({
      availability: availability({
        transfer: { enabled: false },
        discharge: { enabled: false },
        disabledReason: 'missingServerPrivileges',
      }),
      hasBed: true,
      hasPendingMove: false,
    });

    expect(result.transfer.reason).toBeNull();
    expect(result.discharge.reason).toBeNull();
  });
});
