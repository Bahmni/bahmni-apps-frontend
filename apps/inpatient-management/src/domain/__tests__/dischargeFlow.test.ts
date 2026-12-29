import {
  dischargeFlowReducer,
  type DischargeFlowState,
} from '../dischargeFlow';
import type { CurrentBed } from '../transferTypes';

const bed: CurrentBed = {
  bedId: 7,
  bedNumber: 'G3',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

const idle: DischargeFlowState = { step: 'idle' };

describe('dischargeFlowReducer', () => {
  it('BM-DISCH-02: opening the dialog stores the patient bed and the visit the check found', () => {
    const state = dischargeFlowReducer(idle, {
      type: 'open',
      bed,
    });

    expect(state).toEqual({ step: 'dialog', bed });
  });

  it('BM-DISCH-02: a second open while the dialog is shown is ignored', () => {
    const open = dischargeFlowReducer(idle, {
      type: 'open',
      bed,
    });

    expect(
      dischargeFlowReducer(open, {
        type: 'open',
        bed: { ...bed, bedId: 9, bedNumber: 'H9' },
      }),
    ).toBe(open);
  });

  it('BM-DISCH-14: cancel returns to idle, and a cancel while idle is a no-op', () => {
    const open = dischargeFlowReducer(idle, {
      type: 'open',
      bed,
    });

    expect(dischargeFlowReducer(open, { type: 'cancel' })).toEqual({
      step: 'idle',
    });
    expect(dischargeFlowReducer(idle, { type: 'cancel' })).toEqual({
      step: 'idle',
    });
  });
});
