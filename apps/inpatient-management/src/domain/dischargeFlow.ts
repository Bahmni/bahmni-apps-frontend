import type { CurrentBed } from './transferTypes';

export type DischargeFlowState =
  | { step: 'idle' }
  | { step: 'dialog'; bed: CurrentBed };

export type DischargeFlowEvent =
  | { type: 'open'; bed: CurrentBed }
  | { type: 'cancel' };

/** The Discharge Summary dialog flow; the visit check's state is the mutation's, not a reducer state (FR-DISCH-003/004). */
export const dischargeFlowReducer = (
  state: DischargeFlowState,
  event: DischargeFlowEvent,
): DischargeFlowState => {
  switch (event.type) {
    case 'open':
      return state.step === 'idle' ? { step: 'dialog', bed: event.bed } : state;
    case 'cancel':
      return { step: 'idle' };
  }
};
