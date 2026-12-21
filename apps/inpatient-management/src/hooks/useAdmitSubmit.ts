import { useCallback, type Dispatch, type SetStateAction } from 'react';
import type { AdmitFlowState } from '../domain/admitFlow';
import type { NoteConcept } from '../domain/admitRequest';
import type { PendingAssignment } from '../domain/admitTypes';
import type { VisitSummary } from '../services/visit/models';
import { useAdmitPatient } from './useAdmitPatient';
import { useAdmitOutcomeEffects, useAdmitRetry } from './useAdmitRetry';

/** The state of the open Admit Summary: the bed snapshot and the branch the confirmation runs. */
export type SummaryState = Extract<AdmitFlowState, { step: 'summary' }>;

interface AdmitSubmitInput {
  patientUuid: string;
  visitSummary: VisitSummary | null;
  noteText: string;
  noteConcept: NoteConcept | null;
  /** Closes the dialogs and clears the note. */
  close: () => void;
  setPendingAssignment: Dispatch<SetStateAction<PendingAssignment | null>>;
}

/** Confirming the Admit Summary (FR-ADMIT-012) and retrying a pending assignment (FR-ADMIT-016, 037). */
export const useAdmitSubmit = ({
  patientUuid,
  visitSummary,
  noteText,
  noteConcept,
  close,
  setPendingAssignment,
}: AdmitSubmitInput) => {
  const admit = useAdmitPatient();
  const onOutcome = useAdmitOutcomeEffects(close, setPendingAssignment);
  const onRetryAssignment = useAdmitRetry(onOutcome, setPendingAssignment);

  const onConfirm = useCallback(
    ({ bed, branch, infoToastAfterConvert }: SummaryState) => {
      admit.mutate(
        {
          mode: 'admit',
          patientUuid,
          selectedBed: bed,
          branch,
          visitSummary,
          noteText,
          noteConcept,
          infoToastAfterConvert,
        },
        { onSuccess: onOutcome },
      );
    },
    [admit, noteConcept, noteText, onOutcome, patientUuid, visitSummary],
  );

  return { onConfirm, onRetryAssignment };
};
