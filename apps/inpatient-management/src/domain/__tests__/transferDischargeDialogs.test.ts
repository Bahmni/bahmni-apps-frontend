import type { DischargeFlowState } from '../dischargeFlow';
import {
  buildDischargeDialog,
  buildTransferDialog,
  type DialogNotes,
} from '../transferDischargeDialogs';
import type { TransferFlowState } from '../transferFlow';
import type { CurrentBed, MoveTarget } from '../transferTypes';

const FROM: CurrentBed = {
  bedId: 6,
  bedNumber: 'G2',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'Room-1',
};
const TO: MoveTarget = {
  bedId: 8,
  bedNumber: 'G4',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'Room-1',
};

const notes = (): DialogNotes => ({
  conceptName: 'Adt Notes',
  noteState: 'ready',
  noteText: 'draft',
  setNoteText: jest.fn(),
});

const input = (
  overrides: Partial<Parameters<typeof buildTransferDialog>[1]> = {},
) => ({
  patientName: 'ZZ SpikeOne',
  notes: notes(),
  isPending: false,
  anyPending: false,
  onSubmit: jest.fn(),
  onClose: jest.fn(),
  ...overrides,
});

describe('buildTransferDialog', () => {
  const OPEN: TransferFlowState = { step: 'dialog', from: FROM, to: TO };

  it('FR-XFER-003: an open flow gives an open dialog with the click-time from and to beds and the notes draft', () => {
    const given = input();

    const dialog = buildTransferDialog(OPEN, given);

    expect(dialog).toMatchObject({
      open: true,
      from: FROM,
      to: TO,
      patientName: 'ZZ SpikeOne',
      conceptName: 'Adt Notes',
      noteState: 'ready',
      noteText: 'draft',
      isPending: false,
    });
    expect(dialog.onNoteChange).toBe(given.notes.setNoteText);
    expect(dialog.onSubmit).toBe(given.onSubmit);
  });

  it('an idle flow gives a closed dialog with no beds', () => {
    const dialog = buildTransferDialog({ step: 'idle' }, input());

    expect(dialog).toMatchObject({ open: false, from: null, to: null });
  });

  it('FR-XFER-004: Cancel, Escape and X close the dialog when nothing is running', () => {
    const given = input();

    buildTransferDialog(OPEN, given).onCancel();

    expect(given.onClose).toHaveBeenCalledTimes(1);
  });

  it('FR-XFER-004: while any ADT mutation is running the cancel handler does nothing', () => {
    const given = input({ anyPending: true });

    buildTransferDialog(OPEN, given).onCancel();

    expect(given.onClose).not.toHaveBeenCalled();
  });

  it('shows the pending state of its own mutation', () => {
    expect(
      buildTransferDialog(OPEN, input({ isPending: true })).isPending,
    ).toBe(true);
  });
});

describe('buildDischargeDialog', () => {
  const OPEN: DischargeFlowState = { step: 'dialog', bed: FROM };

  it('FR-DISCH-004: an open flow gives an open dialog with the bed, the patient and the notes draft', () => {
    const given = input();

    const dialog = buildDischargeDialog(OPEN, given);

    expect(dialog).toMatchObject({
      open: true,
      bed: FROM,
      patientName: 'ZZ SpikeOne',
      conceptName: 'Adt Notes',
      noteText: 'draft',
    });
    expect(dialog.onNoteChange).toBe(given.notes.setNoteText);
  });

  it('an idle flow gives a closed dialog with no bed', () => {
    expect(buildDischargeDialog({ step: 'idle' }, input())).toMatchObject({
      open: false,
      bed: null,
    });
  });

  it('FR-DISCH-004: cancel is inert while any ADT mutation runs, and closes otherwise', () => {
    const busy = input({ anyPending: true });
    buildDischargeDialog(OPEN, busy).onCancel();
    expect(busy.onClose).not.toHaveBeenCalled();

    const idle = input();
    buildDischargeDialog(OPEN, idle).onCancel();
    expect(idle.onClose).toHaveBeenCalledTimes(1);
  });
});
