import type { AdmitDecision } from '../admitBranch';
import {
  admitFlowReducer,
  type AdmitFlowState,
  type BedSnapshot,
} from '../admitFlow';

const bed: BedSnapshot = {
  bedId: 8,
  bedNumber: 'G4',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'Room-1',
};
const idle: AdmitFlowState = { step: 'idle' };
const summaryDecision: AdmitDecision = {
  dialog: 'summary',
  branch: 'plain',
  infoToastAfterConvert: false,
};
const visitChangeDecision: AdmitDecision = {
  dialog: 'visit-change',
  branch: 'plain',
  infoToastAfterConvert: false,
};

describe('admitFlowReducer', () => {
  it('BM-ADMIT-38: a click while a dialog is open changes nothing', () => {
    const open = admitFlowReducer(idle, {
      type: 'click',
      bed,
      decision: summaryDecision,
    });
    expect(
      admitFlowReducer(open, {
        type: 'click',
        bed: { ...bed, bedId: 9 },
        decision: visitChangeDecision,
      }),
    ).toBe(open);
  });

  it('BM-ADMIT-14: an answer that arrives when no question is open changes nothing', () => {
    expect(admitFlowReducer(idle, { type: 'answer', branch: 'convert' })).toBe(
      idle,
    );
  });
});
