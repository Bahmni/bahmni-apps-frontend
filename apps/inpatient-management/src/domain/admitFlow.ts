import type { AdmitBranch, AdmitDecision } from './admitBranch';
import type { SelectedTargetBed } from './bedSelection';

/** The bed as it was when Admit was clicked; dialogs and chain use only this copy (FR-ADMIT-038). */
export type BedSnapshot = Pick<
  SelectedTargetBed,
  'bedId' | 'bedNumber' | 'wardUuid' | 'wardName' | 'roomName'
>;

export type AdmitFlowState =
  | { step: 'idle' }
  | { step: 'visit-change'; bed: BedSnapshot }
  | {
      step: 'summary';
      bed: BedSnapshot;
      branch: AdmitBranch;
      infoToastAfterConvert: boolean;
    };

export type AdmitFlowEvent =
  | { type: 'click'; bed: BedSnapshot; decision: AdmitDecision }
  | { type: 'answer'; branch: AdmitBranch }
  | { type: 'cancel' };

/** The bed of a selection as the dialogs and the chain keep it (FR-ADMIT-038). */
export const toBedSnapshot = (bed: SelectedTargetBed): BedSnapshot => ({
  bedId: bed.bedId,
  bedNumber: bed.bedNumber,
  wardUuid: bed.wardUuid,
  wardName: bed.wardName,
  roomName: bed.roomName,
});

const IDLE: AdmitFlowState = { step: 'idle' };

/** Which dialog is open (FR-ADMIT-009/010/034): cancelling from any step forgets everything. */
export const admitFlowReducer = (
  state: AdmitFlowState,
  event: AdmitFlowEvent,
): AdmitFlowState => {
  if (event.type === 'cancel') return IDLE;
  if (event.type === 'click') {
    if (state.step !== 'idle') return state;
    const { bed, decision } = event;
    return decision.dialog === 'visit-change'
      ? { step: 'visit-change', bed }
      : {
          step: 'summary',
          bed,
          branch: decision.branch,
          infoToastAfterConvert: decision.infoToastAfterConvert,
        };
  }
  return state.step === 'visit-change'
    ? {
        step: 'summary',
        bed: state.bed,
        branch: event.branch,
        infoToastAfterConvert: false,
      }
    : state;
};
