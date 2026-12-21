import { useTranslation } from '@bahmni/services';
import type { AdtActionSlot } from '@bahmni/widgets';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  DISCH_CHECKING_VISIT_KEY,
  DISCH_TITLE_KEYS,
  TRANSFER_DISCHARGE_IDS,
  XFER_TITLE_KEYS,
} from '../constants/transferDischarge';
import { dischargeFlowReducer } from '../domain/dischargeFlow';
import {
  getTransferDischargeControlState,
  type SiblingDisabledReason,
} from '../domain/transferControls';
import { transferFlowReducer } from '../domain/transferFlow';
import {
  toCurrentBed,
  type CurrentBed,
  type MoveTarget,
  type PendingMove,
  VisitCheck,
} from '../domain/transferTypes';
import { useAdmitNotes, type NoteState } from './useAdmitNotes';
import { useAdtActionState } from './useAdtActionState';
import { useAdtNotify } from './useAdtNotify';
import { useDischargePatient } from './useDischargePatient';
import { useDischargeVisitCheck } from './useDischargeVisitCheck';
import { usePendingMove } from './usePendingMove';
import { useSelectedTargetBed } from './useSelectedTargetBed';
import { useTransferPatient } from './useTransferPatient';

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

export interface TransferDischargeFlow {
  transferSlot: AdtActionSlot;
  dischargeSlot: AdtActionSlot;
  transferDialog: TransferDialogState;
  dischargeDialog: DischargeDialogState;
  transferReasonKey: SiblingDisabledReason;
  dischargeReasonKey: SiblingDisabledReason;
  transferReasonId: string;
  dischargeReasonId: string;
  pendingMove: PendingMove | null;
  onRetryMove: () => void;
  onDismissMove: () => void;
  isCheckingVisit: boolean;
  checkingVisitKey: string;
}

const TRANSFER_IDLE = { step: 'idle' } as const;
const DISCHARGE_IDLE = { step: 'idle' } as const;

/**
 * The Transfer and Discharge flow of the ADT row (FR-XFER-001..018, FR-DISCH-001..015): the two slots, both dialogs,
 * the notes drafts, the pending move and the click-time visit check. Server data stays in the queries (R-20).
 */
export const useTransferDischargeFlow = (
  patientUuid: string,
): TransferDischargeFlow => {
  const { t } = useTranslation();
  const { availability, patient, patientBed } = useAdtActionState(
    patientUuid,
    false,
  );
  const { selectedBed } = useSelectedTargetBed();
  const { pendingMove, setPendingMove } = usePendingMove(patientUuid);
  const [transferState, dispatchTransfer] = useReducer(
    transferFlowReducer,
    TRANSFER_IDLE,
  );
  const [dischargeState, dispatchDischarge] = useReducer(
    dischargeFlowReducer,
    DISCHARGE_IDLE,
  );
  const transferNotes = useAdmitNotes(transferState.step === 'dialog');
  const dischargeNotes = useAdmitNotes(dischargeState.step === 'dialog');
  const transfer = useTransferPatient();
  const discharge = useDischargePatient();
  const visitCheck = useDischargeVisitCheck();
  const { notify } = useAdtNotify();
  const currentPatientRef = useRef(patientUuid);
  useEffect(() => {
    currentPatientRef.current = patientUuid;
    // A dialog belongs to the patient it was opened for: a patient change never leaves it open for the next one.
    dispatchTransfer({ type: 'cancel' });
    dispatchDischarge({ type: 'cancel' });
  }, [patientUuid]);

  const currentBed = patientBed ? toCurrentBed(patientBed) : null;
  const controls = getTransferDischargeControlState({
    availability,
    hasBed: patientBed !== null,
    hasPendingMove: pendingMove !== null,
  });
  const patientName = patient?.fullName ?? '';

  const closeTransfer = useCallback(() => {
    dispatchTransfer({ type: 'cancel' });
    transferNotes.setNoteText('');
  }, [transferNotes]);
  const closeDischarge = useCallback(() => {
    dispatchDischarge({ type: 'cancel' });
    dischargeNotes.setNoteText('');
  }, [dischargeNotes]);

  const onTransferClick = useCallback(() => {
    if (!controls.transfer.enabled) {
      // Defensive guard for a programmatic activation of a disabled control (FR-XFER-002); the button is disabled.
      if (controls.transfer.reason === 'noBedSelected') {
        notify(
          'error',
          XFER_TITLE_KEYS.error,
          t('SELECT_BED_TO_TRANSFER_MESSAGE'),
        );
      }
      return;
    }
    if (!selectedBed || !currentBed) return;
    dispatchTransfer({
      type: 'open',
      from: currentBed,
      to: {
        bedId: selectedBed.bedId,
        bedNumber: selectedBed.bedNumber,
        wardUuid: selectedBed.wardUuid,
        wardName: selectedBed.wardName,
        roomName: selectedBed.roomName,
      },
    });
  }, [
    controls.transfer.enabled,
    controls.transfer.reason,
    currentBed,
    notify,
    selectedBed,
    t,
  ]);

  const onTransferSubmit = useCallback(() => {
    if (transferState.step !== 'dialog') return;
    transfer.mutate(
      {
        mode: 'transfer',
        patientUuid,
        from: transferState.from,
        to: transferState.to,
        noteText: transferNotes.noteText,
        noteConcept: transferNotes.noteConcept,
      },
      {
        onSuccess: (outcome) => {
          if (outcome.kind === 'partial') {
            setPendingMove(outcome.pending);
            closeTransfer();
          } else if (
            outcome.kind === 'success' ||
            outcome.kind === 'bed-taken'
          ) {
            closeTransfer();
          }
        },
      },
    );
  }, [
    closeTransfer,
    patientUuid,
    setPendingMove,
    transfer,
    transferNotes.noteConcept,
    transferNotes.noteText,
    transferState,
  ]);

  const onRetryMove = useCallback(() => {
    if (!pendingMove) return;
    transfer.mutate(
      { mode: 'retry', pending: pendingMove },
      {
        onSuccess: (outcome) => {
          if (outcome.kind === 'success') setPendingMove(null);
          else if (outcome.kind === 'partial') setPendingMove(outcome.pending);
        },
      },
    );
  }, [pendingMove, setPendingMove, transfer]);

  const onDischargeClick = useCallback(() => {
    if (!controls.discharge.enabled || !currentBed) return;
    const clickedPatient = patientUuid;
    visitCheck.mutate(clickedPatient, {
      onSuccess: (result: VisitCheck) => {
        if (currentPatientRef.current !== clickedPatient) return;
        if (result.ok) {
          dispatchDischarge({ type: 'open', bed: currentBed });
        } else {
          notify('error', DISCH_TITLE_KEYS.error, t('NO_ACTIVE_VISIT_MESSAGE'));
        }
      },
    });
  }, [
    controls.discharge.enabled,
    currentBed,
    notify,
    patientUuid,
    t,
    visitCheck,
  ]);

  const onDischargeSubmit = useCallback(() => {
    if (dischargeState.step !== 'dialog') return;
    discharge.mutate(
      {
        patientUuid,
        bed: dischargeState.bed,
        noteText: dischargeNotes.noteText,
        noteConcept: dischargeNotes.noteConcept,
      },
      {
        onSuccess: (outcome) => {
          if (
            outcome.kind === 'success' ||
            outcome.kind === 'already-released'
          ) {
            closeDischarge();
          }
        },
      },
    );
  }, [
    closeDischarge,
    discharge,
    dischargeNotes.noteConcept,
    dischargeNotes.noteText,
    dischargeState,
    patientUuid,
  ]);

  const isPending = transfer.isPending || discharge.isPending;
  const transferReasonId = controls.transfer.reason
    ? TRANSFER_DISCHARGE_IDS.transferReason
    : undefined;
  const dischargeReasonId = controls.discharge.reason
    ? TRANSFER_DISCHARGE_IDS.dischargeReason
    : undefined;

  return {
    transferSlot: {
      onClick: onTransferClick,
      enabled: controls.transfer.enabled,
      reasonId: transferReasonId,
      isPending: transfer.isPending,
    },
    dischargeSlot: {
      onClick: onDischargeClick,
      enabled: controls.discharge.enabled,
      reasonId: dischargeReasonId,
      isPending: visitCheck.isPending || discharge.isPending,
    },
    transferDialog: {
      open: transferState.step === 'dialog',
      from: transferState.step === 'dialog' ? transferState.from : null,
      to: transferState.step === 'dialog' ? transferState.to : null,
      patientName,
      conceptName: transferNotes.conceptName,
      noteState: transferNotes.noteState,
      noteText: transferNotes.noteText,
      isPending: transfer.isPending,
      onNoteChange: transferNotes.setNoteText,
      onSubmit: onTransferSubmit,
      onCancel: () => {
        if (!isPending) closeTransfer();
      },
    },
    dischargeDialog: {
      open: dischargeState.step === 'dialog',
      bed: dischargeState.step === 'dialog' ? dischargeState.bed : null,
      patientName,
      conceptName: dischargeNotes.conceptName,
      noteState: dischargeNotes.noteState,
      noteText: dischargeNotes.noteText,
      isPending: discharge.isPending,
      onNoteChange: dischargeNotes.setNoteText,
      onSubmit: onDischargeSubmit,
      onCancel: () => {
        if (!isPending) closeDischarge();
      },
    },
    transferReasonKey: controls.transfer.reason,
    dischargeReasonKey: controls.discharge.reason,
    transferReasonId: TRANSFER_DISCHARGE_IDS.transferReason,
    dischargeReasonId: TRANSFER_DISCHARGE_IDS.dischargeReason,
    pendingMove,
    onRetryMove,
    onDismissMove: () => setPendingMove(null),
    isCheckingVisit: visitCheck.isPending,
    checkingVisitKey: DISCH_CHECKING_VISIT_KEY,
  };
};
