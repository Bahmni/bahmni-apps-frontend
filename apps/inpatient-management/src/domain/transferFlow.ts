import type { CurrentBed, MoveTarget } from './transferTypes';

export type TransferFlowState =
  | { step: 'idle' }
  | { step: 'dialog'; from: CurrentBed; to: MoveTarget };

export type TransferFlowEvent =
  | { type: 'open'; from: CurrentBed; to: MoveTarget }
  | { type: 'cancel' };

/** The Patient Movement dialog flow: the click-time snapshot is stored and cannot be replaced under an open dialog (FR-XFER-003/004). */
export const transferFlowReducer = (
  state: TransferFlowState,
  event: TransferFlowEvent,
): TransferFlowState => {
  switch (event.type) {
    case 'open':
      return state.step === 'idle'
        ? { step: 'dialog', from: event.from, to: event.to }
        : state;
    case 'cancel':
      return { step: 'idle' };
  }
};
