import { act, renderHook } from '@testing-library/react';
import type { AdtAvailability } from '../../domain/adtAvailability';
import type {
  DischargeInput,
  PendingMove,
  TransferMutationInput,
} from '../../domain/transferTypes';
import { useAdmitNotes } from '../useAdmitNotes';
import { useAdtActionState } from '../useAdtActionState';
import { useAdtNotify } from '../useAdtNotify';
import { useDischargePatient } from '../useDischargePatient';
import { useDischargeVisitCheck } from '../useDischargeVisitCheck';
import { useSelectedTargetBed } from '../useSelectedTargetBed';
import { useTransferDischargeFlow } from '../useTransferDischargeFlow';
import { useTransferPatient } from '../useTransferPatient';

jest.mock('../useAdtActionState');
jest.mock('../useAdmitNotes');
jest.mock('../useAdtNotify');
jest.mock('../useDischargePatient');
jest.mock('../useDischargeVisitCheck');
jest.mock('../useSelectedTargetBed');
jest.mock('../useTransferPatient');

const mockTransferMutate = jest.fn();
const mockDischargeMutate = jest.fn();
const mockVisitCheckMutate = jest.fn();
const mockNotify = jest.fn();
const mockSetNote = jest.fn();

const availability: AdtAvailability = {
  isContainerVisible: true,
  admit: { enabled: false },
  transfer: { enabled: true },
  discharge: { enabled: true },
  disabledReason: null,
};

const patientBed = {
  bedId: 6,
  bedNumber: 'G2',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

const selectedBed = {
  bedId: 8,
  bedNumber: 'G4',
  status: 'AVAILABLE',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

const pending: PendingMove = {
  patientUuid: 'p1',
  encounterUuid: 'e1',
  toBedId: 8,
  toBedNumber: 'G4',
  toWardUuid: 'w1',
  fromBedId: 6,
  fromBedNumber: 'G2',
  fromWardUuid: 'w1',
};

beforeEach(() => {
  jest.resetAllMocks();
  (useAdtActionState as jest.Mock).mockReturnValue({
    availability,
    patient: { fullName: 'ZZ SpikeOne' },
    patientBed,
  });
  (useSelectedTargetBed as jest.Mock).mockReturnValue({ selectedBed });
  (useAdmitNotes as jest.Mock).mockReturnValue({
    conceptName: 'Adt Notes',
    noteConcept: null,
    noteState: 'ready',
    noteText: 'note',
    setNoteText: mockSetNote,
  });
  (useAdtNotify as jest.Mock).mockReturnValue({
    notify: mockNotify,
    notifyFailure: jest.fn(),
  });
  (useTransferPatient as jest.Mock).mockReturnValue({
    mutate: mockTransferMutate,
    isPending: false,
  });
  (useDischargePatient as jest.Mock).mockReturnValue({
    mutate: mockDischargeMutate,
    isPending: false,
  });
  (useDischargeVisitCheck as jest.Mock).mockReturnValue({
    mutate: mockVisitCheckMutate,
    isPending: false,
  });
});

const setup = (patientUuid = 'p1') =>
  renderHook(({ uuid }) => useTransferDischargeFlow(uuid), {
    initialProps: { uuid: patientUuid },
  });

describe('useTransferDischargeFlow', () => {
  it('BM-XFER-02, BM-XFER-03: the slot is disabled with its reason when no different bed is selected, and a programmatic click opens nothing', () => {
    (useAdtActionState as jest.Mock).mockReturnValue({
      availability: {
        ...availability,
        transfer: { enabled: false },
        disabledReason: 'noBedSelected',
      },
      patient: { fullName: 'ZZ SpikeOne' },
      patientBed,
    });
    const { result } = setup();

    expect(result.current.transferSlot).toEqual({
      onClick: expect.any(Function),
      enabled: false,
      reasonId: 'adt-transfer-reason',
      isPending: false,
    });
    expect(result.current.transferReasonKey).toBe('noBedSelected');
    act(() => result.current.transferSlot.onClick());
    expect(result.current.transferDialog.open).toBe(false);
    expect(mockNotify).toHaveBeenCalledWith(
      'error',
      'INPATIENT_XFER_NOTIFICATION_ERROR_TITLE',
      'Please select a bed to transfer the patient',
    );
  });

  it('BM-XFER-10: a submit whose chain does not report success leaves the dialog open and Move available', () => {
    const { result } = setup();
    act(() => result.current.transferSlot.onClick());
    act(() => result.current.transferDialog.onSubmit());

    expect(mockTransferMutate).toHaveBeenCalledTimes(1);
    expect(result.current.transferDialog.open).toBe(true);
  });

  it('BM-XFER-04, BM-XFER-06, BM-XFER-29: the click snapshots the beds, confirming runs the mutation, a partial outcome records the pending move and blocks both slots, Dismiss clears it, and Retry re-enters in retry mode', () => {
    const { result } = setup();

    act(() => result.current.transferSlot.onClick());
    expect(result.current.transferDialog.open).toBe(true);
    expect(result.current.transferDialog.from).toEqual({
      bedId: 6,
      bedNumber: 'G2',
      wardUuid: 'w1',
      wardName: 'General Ward',
      roomName: 'General Ward Room-1',
    });
    expect(result.current.transferDialog.to?.bedNumber).toBe('G4');

    act(() => result.current.transferDialog.onSubmit());
    const [input, options] = mockTransferMutate.mock.calls[0] as [
      TransferMutationInput,
      { onSuccess: (outcome: unknown) => void },
    ];
    expect(input).toEqual(
      expect.objectContaining({ mode: 'transfer', patientUuid: 'p1' }),
    );

    act(() => options.onSuccess({ kind: 'partial', pending }));
    expect(result.current.pendingMove).toEqual(pending);
    expect(result.current.transferDialog.open).toBe(false);
    expect(result.current.transferSlot.enabled).toBe(false);
    expect(result.current.dischargeSlot.enabled).toBe(false);
    expect(result.current.transferReasonKey).toBe('pendingMove');

    act(() => result.current.onRetryMove());
    expect(mockTransferMutate.mock.calls[1][0]).toEqual({
      mode: 'retry',
      pending,
    });
    act(() => result.current.onDismissMove());
    expect(result.current.pendingMove).toBeNull();
    // FR-XFER-004 step 6: the expired draft is cleared when the dialog closes.
    expect(mockSetNote).toHaveBeenCalledWith('');
  });

  it('BM-DISCH-02, BM-DISCH-03, BM-DISCH-24: the click runs the fresh visit check; a found visit opens the dialog, no visit notifies, and a late result for another patient is discarded', () => {
    const { result, rerender } = setup('p1');

    act(() => result.current.dischargeSlot.onClick());
    const [clickedPatient, options] = mockVisitCheckMutate.mock.calls[0] as [
      string,
      { onSuccess: (result: unknown) => void },
    ];
    expect(clickedPatient).toBe('p1');

    act(() =>
      options.onSuccess({ ok: true, visitUuid: 'v1', visitTypeName: 'IPD' }),
    );
    expect(result.current.dischargeDialog.open).toBe(true);
    expect(result.current.dischargeDialog.bed?.bedNumber).toBe('G2');

    rerender({ uuid: 'p2' });
    act(() => result.current.dischargeSlot.onClick());
    const [, lateOptions] = mockVisitCheckMutate.mock.calls[1] as [
      string,
      { onSuccess: (result: unknown) => void },
    ];
    rerender({ uuid: 'p3' });
    act(() =>
      lateOptions.onSuccess({
        ok: true,
        visitUuid: 'v2',
        visitTypeName: 'IPD',
      }),
    );
    expect(result.current.dischargeDialog.open).toBe(false);
  });

  it('BM-DISCH-03: a no-visit result raises the notification instead of opening the dialog', () => {
    const { result } = setup();

    act(() => result.current.dischargeSlot.onClick());
    const [, options] = mockVisitCheckMutate.mock.calls[0] as [
      string,
      { onSuccess: (result: unknown) => void },
    ];
    act(() => options.onSuccess({ ok: false, kind: 'no-active-visit' }));

    expect(result.current.dischargeDialog.open).toBe(false);
    expect(mockNotify).toHaveBeenCalledWith(
      'error',
      'INPATIENT_DISCH_NOTIFICATION_ERROR_TITLE',
      'No active visit found for this patient',
    );
  });

  it('BM-DISCH-06: confirming posts the discharge with the click-time bed and closes on success', () => {
    const { result } = setup();

    act(() => result.current.dischargeSlot.onClick());
    const [, checkOptions] = mockVisitCheckMutate.mock.calls[0] as [
      string,
      { onSuccess: (result: unknown) => void },
    ];
    act(() =>
      checkOptions.onSuccess({
        ok: true,
        visitUuid: 'v1',
        visitTypeName: 'IPD',
      }),
    );

    act(() => result.current.dischargeDialog.onSubmit());
    const [input, options] = mockDischargeMutate.mock.calls[0] as [
      DischargeInput,
      { onSuccess: (outcome: unknown) => void },
    ];
    expect(input.bed.bedNumber).toBe('G2');
    act(() => options.onSuccess({ kind: 'success' }));
    expect(result.current.dischargeDialog.open).toBe(false);
    // FR-DISCH-005 step 4: the notes are cleared after a successful discharge.
    expect(mockSetNote).toHaveBeenCalledWith('');
  });
});

describe('useTransferDischargeFlow: guards and cancel', () => {
  it('FR-XFER-002, FR-DISCH-015 defensive guards: submitting or clicking with no open dialog does nothing, Cancel closes an idle dialog, and a missing bed blocks the click', () => {
    const { result } = setup();

    act(() => result.current.transferDialog.onSubmit());
    act(() => result.current.dischargeDialog.onSubmit());
    act(() => result.current.onRetryMove());
    expect(mockTransferMutate).not.toHaveBeenCalled();
    expect(mockDischargeMutate).not.toHaveBeenCalled();

    act(() => result.current.transferSlot.onClick());
    mockSetNote.mockClear();
    act(() => result.current.transferDialog.onCancel());
    expect(result.current.transferDialog.open).toBe(false);
    expect(mockSetNote).toHaveBeenCalledWith('');

    act(() => result.current.dischargeSlot.onClick());
    const [, checkOptions] = mockVisitCheckMutate.mock.calls[0] as [
      string,
      { onSuccess: (result: unknown) => void },
    ];
    act(() =>
      checkOptions.onSuccess({
        ok: true,
        visitUuid: 'v1',
        visitTypeName: 'IPD',
      }),
    );
    mockSetNote.mockClear();
    act(() => result.current.dischargeDialog.onCancel());
    expect(result.current.dischargeDialog.open).toBe(false);
    expect(mockSetNote).toHaveBeenCalledWith('');

    (useAdtActionState as jest.Mock).mockReturnValue({
      availability,
      patient: { fullName: 'ZZ SpikeOne' },
      patientBed: null,
    });
    const noBed = setup();
    act(() => noBed.result.current.transferSlot.onClick());
    act(() => noBed.result.current.dischargeSlot.onClick());
    expect(noBed.result.current.transferDialog.open).toBe(false);
    expect(mockVisitCheckMutate).toHaveBeenCalledTimes(1);
  });

  it('BM-XFER-12: a successful Retry clears the pending move, and the visit-check pending state is exposed to the row', () => {
    const { result } = setup();
    act(() => result.current.transferSlot.onClick());
    act(() => result.current.transferDialog.onSubmit());
    const [, options] = mockTransferMutate.mock.calls[0] as [
      TransferMutationInput,
      { onSuccess: (outcome: unknown) => void },
    ];
    act(() => options.onSuccess({ kind: 'partial', pending }));
    expect(result.current.pendingMove).toEqual(pending);

    act(() => result.current.onRetryMove());
    const retryOptions = mockTransferMutate.mock.calls[1][1] as {
      onSuccess: (outcome: unknown) => void;
    };
    act(() => retryOptions.onSuccess({ kind: 'success' }));
    expect(result.current.pendingMove).toBeNull();

    (useDischargeVisitCheck as jest.Mock).mockReturnValue({
      mutate: mockVisitCheckMutate,
      isPending: true,
    });
    const checking = setup();
    expect(checking.result.current.isCheckingVisit).toBe(true);
    expect(checking.result.current.dischargeSlot.isPending).toBe(true);
  });
});

describe('useTransferDischargeFlow: outcome branches', () => {
  it('BM-XFER-07, BM-XFER-11, BM-XFER-12, BM-DISCH-09: every outcome closes or updates the flow as specified', () => {
    const { result } = setup();

    // Transfer success closes the dialog.
    act(() => result.current.transferSlot.onClick());
    act(() => result.current.transferDialog.onSubmit());
    const [, success] = mockTransferMutate.mock.calls[0] as [
      TransferMutationInput,
      { onSuccess: (outcome: unknown) => void },
    ];
    act(() =>
      success.onSuccess({
        kind: 'success',
        encounterUuid: 'e1',
        bedConflict: false,
      }),
    );
    expect(result.current.transferDialog.open).toBe(false);

    // A bed taken at the target closes it too.
    act(() => result.current.transferSlot.onClick());
    act(() => result.current.transferDialog.onSubmit());
    const [, taken] = mockTransferMutate.mock.calls[1] as [
      TransferMutationInput,
      { onSuccess: (outcome: unknown) => void },
    ];
    act(() => taken.onSuccess({ kind: 'bed-taken', occupantIdentifier: null }));
    expect(result.current.transferDialog.open).toBe(false);

    // Retry outcomes: bed-taken clears the pending move; partial keeps it.
    act(() => result.current.transferSlot.onClick());
    act(() => result.current.transferDialog.onSubmit());
    const [, partial] = mockTransferMutate.mock.calls[2] as [
      TransferMutationInput,
      { onSuccess: (outcome: unknown) => void },
    ];
    act(() => partial.onSuccess({ kind: 'partial', pending }));
    act(() => result.current.onRetryMove());
    const retryTaken = mockTransferMutate.mock.calls[3][1] as {
      onSuccess: (outcome: unknown) => void;
    };
    act(() =>
      retryTaken.onSuccess({ kind: 'bed-taken', occupantIdentifier: null }),
    );
    // The recorded-but-unmoved transfer stays visible until Retry succeeds or the user dismisses it (SC-003).
    expect(result.current.pendingMove).toEqual(pending);
    act(() => result.current.onDismissMove());

    // Discharge already released closes the dialog.
    act(() => result.current.dischargeSlot.onClick());
    const [, check] = mockVisitCheckMutate.mock.calls[0] as [
      string,
      { onSuccess: (result: unknown) => void },
    ];
    act(() =>
      check.onSuccess({ ok: true, visitUuid: 'v1', visitTypeName: 'IPD' }),
    );
    act(() => result.current.dischargeDialog.onSubmit());
    const [, released] = mockDischargeMutate.mock.calls[0] as [
      DischargeInput,
      { onSuccess: (outcome: unknown) => void },
    ];
    act(() => released.onSuccess({ kind: 'already-released' }));
    expect(result.current.dischargeDialog.open).toBe(false);
  });

  it('BM-XFER-16, BM-DISCH-23: while a chain runs the dialog reports pending and Cancel does nothing', () => {
    (useTransferPatient as jest.Mock).mockReturnValue({
      mutate: mockTransferMutate,
      isPending: true,
    });
    const { result } = setup();
    act(() => result.current.transferSlot.onClick());
    act(() => result.current.transferDialog.onCancel());
    expect(result.current.transferDialog.isPending).toBe(true);
    expect(result.current.transferDialog.open).toBe(true);

    (useDischargePatient as jest.Mock).mockReturnValue({
      mutate: mockDischargeMutate,
      isPending: true,
    });
    const running = setup();
    act(() => running.result.current.dischargeSlot.onClick());
    const [, check] = mockVisitCheckMutate.mock.calls[0] as [
      string,
      { onSuccess: (result: unknown) => void },
    ];
    act(() =>
      check.onSuccess({ ok: true, visitUuid: 'v1', visitTypeName: 'IPD' }),
    );
    act(() => running.result.current.dischargeDialog.onCancel());
    expect(running.result.current.dischargeDialog.isPending).toBe(true);
    expect(running.result.current.dischargeDialog.open).toBe(true);
  });
});
