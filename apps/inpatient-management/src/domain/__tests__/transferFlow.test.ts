import { transferFlowReducer, type TransferFlowState } from '../transferFlow';
import type { CurrentBed, MoveTarget } from '../transferTypes';

const from: CurrentBed = {
  bedId: 6,
  bedNumber: 'G2',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

const to: MoveTarget = {
  bedId: 7,
  bedNumber: 'G3',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

const idle: TransferFlowState = { step: 'idle' };

describe('transferFlowReducer', () => {
  it('BM-XFER-04: opening the dialog stores the current bed and the target as they were at click time', () => {
    const state = transferFlowReducer(idle, { type: 'open', from, to });

    expect(state).toEqual({ step: 'dialog', from, to });
  });

  it('BM-XFER-04: a second open while the dialog is shown is ignored, so the target cannot change under it', () => {
    const open = transferFlowReducer(idle, { type: 'open', from, to });
    const reopened = transferFlowReducer(open, {
      type: 'open',
      from,
      to: { ...to, bedId: 8, bedNumber: 'G4' },
    });

    expect(reopened).toBe(open);
    expect(reopened).toEqual({ step: 'dialog', from, to });
  });

  it('BM-XFER-16: cancel returns to idle', () => {
    const open = transferFlowReducer(idle, { type: 'open', from, to });

    expect(transferFlowReducer(open, { type: 'cancel' })).toEqual({
      step: 'idle',
    });
    expect(transferFlowReducer(idle, { type: 'cancel' })).toEqual({
      step: 'idle',
    });
  });
});
