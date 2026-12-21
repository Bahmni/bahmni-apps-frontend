import { useCallback, type Dispatch, type SetStateAction } from 'react';
import type {
  AdmitChainInput,
  AdmitOutcome,
  PendingAssignment,
} from '../domain/admitTypes';
import { useAdmitPatient } from './useAdmitPatient';
import { useSelectedTargetBed } from './useSelectedTargetBed';

/**
 * What a returned outcome does to the flow (FR-ADMIT-016, 027): a partial failure keeps the encounter as the pending
 * assignment, a success ends it, and every outcome of an admit (a config error aside) closes the dialogs.
 */
export const useAdmitOutcomeEffects = (
  close: () => void,
  setPendingAssignment: Dispatch<SetStateAction<PendingAssignment | null>>,
) =>
  useCallback(
    (outcome: AdmitOutcome, input: AdmitChainInput) => {
      if (outcome.kind === 'partial') setPendingAssignment(outcome.pending);
      if (outcome.kind === 'success') setPendingAssignment(null);
      if (outcome.kind !== 'config-error' && input.mode === 'admit') close();
    },
    [close, setPendingAssignment],
  );

/** "Retry bed assignment" (FR-ADMIT-016, 037): the saved encounter goes to the newly selected bed, else to the saved bed. */
export const useAdmitRetry = (
  onOutcome: (outcome: AdmitOutcome, input: AdmitChainInput) => void,
  setPendingAssignment: Dispatch<SetStateAction<PendingAssignment | null>>,
) => {
  const admit = useAdmitPatient();
  const { selectedBed } = useSelectedTargetBed();

  return useCallback(
    (pending: PendingAssignment) => {
      const { bedId, bedNumber, wardUuid } = selectedBed ?? pending;
      const target = { ...pending, bedId, bedNumber, wardUuid };
      setPendingAssignment(target);
      admit.mutate(
        { mode: 'retry', pending: target },
        { onSuccess: onOutcome },
      );
    },
    [admit, onOutcome, selectedBed, setPendingAssignment],
  );
};
