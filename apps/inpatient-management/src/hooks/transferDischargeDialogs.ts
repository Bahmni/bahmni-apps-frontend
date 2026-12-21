import type { DischargeFlowState } from '../domain/dischargeFlow';
import type { TransferFlowState } from '../domain/transferFlow';
import type { CurrentBed, MoveTarget } from '../domain/transferTypes';
import type { NoteState } from './useAdmitNotes';

export interface TransferDialogState {
  open: boolean;
  from: CurrentBed | null;
  to: MoveTarget | null;
  patientName: string;
  conceptName: string;
  noteState: NoteState;
  noteText: string;
  isPending: boolean;
  onNoteChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

export interface DischargeDialogState {
  open: boolean;
  bed: CurrentBed | null;
  patientName: string;
  conceptName: string;
  noteState: NoteState;
  noteText: string;
  isPending: boolean;
  onNoteChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

/** The notes draft of one dialog, as `useAdmitNotes` returns it. */
export interface DialogNotes {
  conceptName: string;
  noteState: NoteState;
  noteText: string;
  setNoteText: (value: string) => void;
}

interface DialogInput {
  patientName: string;
  notes: DialogNotes;
  /** The mutation behind this dialog is running. */
  isPending: boolean;
  /** Any ADT mutation is running: Cancel, Escape and X stay inert meanwhile (FR-XFER-004, FR-DISCH-004). */
  anyPending: boolean;
  onSubmit: () => void;
  onClose: () => void;
}

/** The props of the Patient Movement dialog from its reducer state, notes draft and pending flags. */
export const buildTransferDialog = (
  state: TransferFlowState,
  input: DialogInput,
): TransferDialogState => ({
  open: state.step === 'dialog',
  from: state.step === 'dialog' ? state.from : null,
  to: state.step === 'dialog' ? state.to : null,
  patientName: input.patientName,
  conceptName: input.notes.conceptName,
  noteState: input.notes.noteState,
  noteText: input.notes.noteText,
  isPending: input.isPending,
  onNoteChange: input.notes.setNoteText,
  onSubmit: input.onSubmit,
  onCancel: () => {
    if (!input.anyPending) input.onClose();
  },
});

/** The props of the Discharge Summary dialog from its reducer state, notes draft and pending flags. */
export const buildDischargeDialog = (
  state: DischargeFlowState,
  input: DialogInput,
): DischargeDialogState => ({
  open: state.step === 'dialog',
  bed: state.step === 'dialog' ? state.bed : null,
  patientName: input.patientName,
  conceptName: input.notes.conceptName,
  noteState: input.notes.noteState,
  noteText: input.notes.noteText,
  isPending: input.isPending,
  onNoteChange: input.notes.setNoteText,
  onSubmit: input.onSubmit,
  onCancel: () => {
    if (!input.anyPending) input.onClose();
  },
});
