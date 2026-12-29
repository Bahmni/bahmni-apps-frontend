import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { getReadmissionNote, type AdmitBranch } from '../domain/admitBranch';
import { admitFlowReducer, type AdmitFlowState } from '../domain/admitFlow';
import type { PendingAssignment } from '../domain/admitTypes';
import { useInpatientConfig } from '../providers/inpatientConfig';
import { useAdmitClick } from './useAdmitClick';
import { useAdmitNotes } from './useAdmitNotes';
import { useAdmitSubmit } from './useAdmitSubmit';
import { useAdtActionState } from './useAdtActionState';
import { useAdtPending } from './useAdtPending';

export type { NoteState } from './useAdmitNotes';

const IDLE: AdmitFlowState = { step: 'idle' };

/**
 * The Admit flow of the ADT action row (FR-ADMIT-008..010, 016, 027, 034..038): which dialog is open, the bed
 * snapshot, the note draft, the pending assignment and the handlers. Server data stays in the queries (R-20).
 */
export const useAdmitFlow = (patientUuid: string) => {
  const { inpatientConfig } = useInpatientConfig();
  const adtPending = useAdtPending();
  const [state, dispatch] = useReducer(admitFlowReducer, IDLE);
  const notes = useAdmitNotes(state.step === 'summary');
  // The dialog's Escape listener keeps the callback of the render that opened it, so the guard reads the latest value.
  const pendingRef = useRef(adtPending);
  useEffect(() => {
    pendingRef.current = adtPending;
  }, [adtPending]);
  const close = useCallback(() => {
    dispatch({ type: 'cancel' });
    notes.setNoteText('');
  }, [notes]);
  // In memory only: it ends on success, Dismiss or when the row unmounts (FR-ADMIT-027).
  const [pendingAssignment, setPendingAssignment] =
    useState<PendingAssignment | null>(null);
  const actionState = useAdtActionState(
    patientUuid,
    pendingAssignment !== null,
  );
  const submit = useAdmitSubmit({
    patientUuid,
    visitSummary: actionState.visitSummary,
    noteText: notes.noteText,
    noteConcept: notes.noteConcept,
    close,
    setPendingAssignment,
  });
  const onAdmitClick = useAdmitClick(state, dispatch, actionState.visitSummary);

  return {
    controls: actionState.controls,
    patientName: actionState.patient?.fullName ?? '',
    patientIdentifier: actionState.patient?.identifier ?? '',
    visitType: actionState.visitSummary?.visitType ?? '',
    defaultVisitType: inpatientConfig?.defaultVisitType ?? '',
    retryVisitCheck: actionState.retryVisitCheck,
    readmissionNote: getReadmissionNote(
      actionState.visitSummary,
      actionState.patientHasBed,
    ),
    state,
    ...notes,
    ...submit,
    pendingAssignment,
    onDismissPending: () => setPendingAssignment(null),
    isPending: adtPending,
    onAdmitClick,
    onAnswer: (branch: AdmitBranch) => dispatch({ type: 'answer', branch }),
    onCancel: () => {
      if (!pendingRef.current) close();
    },
  };
};
