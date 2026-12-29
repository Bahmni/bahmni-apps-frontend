import { useTranslation } from '@bahmni/services';
import { useActivePractitioner } from '@bahmni/widgets';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import { ADT_MUTATION_KEY } from '../constants/admit';
import { getAdtInvalidationKeys } from '../constants/queryKeys';
import { XFER_TITLE_KEYS } from '../constants/transferDischarge';
import { describeTransferOutcome } from '../domain/transferOutcome';
import type {
  PendingMove,
  TransferMutationInput,
  TransferOutcome,
} from '../domain/transferTypes';
import { loadEncounterConfig } from '../services/loadEncounterConfig';
import {
  runTransferChain,
  runTransferRetryChain,
  type TransferChainDeps,
} from '../services/transferChain';
import { useAdtNotify } from './useAdtNotify';
import { useSelectedTargetBed } from './useSelectedTargetBed';
import { useVisitLocation } from './useVisitLocation';

const targetOf = (input: TransferMutationInput): PendingMove =>
  input.mode === 'transfer'
    ? {
        patientUuid: input.patientUuid,
        encounterUuid: '',
        toBedId: input.to.bedId,
        toBedNumber: input.to.bedNumber,
        toWardUuid: input.to.wardUuid,
        fromBedId: input.from.bedId,
        fromBedNumber: input.from.bedNumber,
        fromWardUuid: input.from.wardUuid,
      }
    : input.pending;

/**
 * The transfer chain as ONE mutation (FR-XFER-004): it owns the single pending state, the invalidation set and the
 * notifications. Retry re-enters it with the saved encounter and never creates a second one.
 */
export const useTransferPatient = () => {
  const queryClient = useQueryClient();
  const { practitioner } = useActivePractitioner();
  const { data: visitLocation } = useVisitLocation();
  const { t } = useTranslation();
  const { notify, notifyFailure } = useAdtNotify();
  const { clearSelectedBed } = useSelectedTargetBed();
  const running = useRef(false);

  const mutation = useMutation<TransferOutcome, Error, TransferMutationInput>({
    mutationKey: ADT_MUTATION_KEY,
    mutationFn: async (input) => {
      try {
        const deps: TransferChainDeps = {
          queryClient,
          config: await loadEncounterConfig(queryClient),
          visitLocationUuid: visitLocation?.uuid,
          practitionerUuid: practitioner?.uuid ?? '',
        };
        return input.mode === 'transfer'
          ? await runTransferChain(input, deps)
          : await runTransferRetryChain(input.pending, deps);
      } catch (error) {
        notifyFailure(
          error,
          XFER_TITLE_KEYS.error,
          'INPATIENT_XFER_ERROR_GENERIC',
        );
        throw error;
      }
    },
    onSuccess: async (outcome, input) => {
      if (
        outcome.kind !== 'config-error' &&
        outcome.kind !== 'no-active-visit' &&
        outcome.kind !== 'visit-check-failed'
      ) {
        const target = targetOf(input);
        await Promise.all(
          getAdtInvalidationKeys({
            patientUuid:
              input.mode === 'transfer'
                ? input.patientUuid
                : input.pending.patientUuid,
            wardUuids: [target.toWardUuid, target.fromWardUuid],
            bedIds: [target.toBedId, target.fromBedId],
          }).map((queryKey) => queryClient.invalidateQueries({ queryKey })),
        );
        if (outcome.kind !== 'partial') clearSelectedBed();
      }
      describeTransferOutcome(outcome, input, t).forEach(
        ({ type, titleKey, message }) => notify(type, titleKey, message),
      );
    },
    onSettled: () => {
      running.current = false;
    },
  });

  const { mutate } = mutation;
  const guardedMutate = useCallback<typeof mutate>(
    (input, options) => {
      if (running.current) return;
      running.current = true;
      mutate(input, options);
    },
    [mutate],
  );

  return { ...mutation, mutate: guardedMutate };
};
