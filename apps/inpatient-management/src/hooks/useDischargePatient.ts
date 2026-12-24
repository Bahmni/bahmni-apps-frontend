import { useTranslation } from '@bahmni/services';
import { useActivePractitioner } from '@bahmni/widgets';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import { ADT_MUTATION_KEY } from '../constants/admit';
import { getAdtInvalidationKeys } from '../constants/queryKeys';
import { DISCH_TITLE_KEYS } from '../constants/transferDischarge';
import { describeDischargeOutcome } from '../domain/dischargeOutcome';
import type { DischargeInput, DischargeOutcome } from '../domain/transferTypes';
import {
  runDischargeChain,
  type DischargeChainDeps,
} from '../services/dischargeChain';
import { loadEncounterConfig } from '../services/loadEncounterConfig';
import { useAdtNotify } from './useAdtNotify';
import { useSelectedTargetBed } from './useSelectedTargetBed';

/** The discharge chain as ONE mutation (FR-DISCH-005): fresh bed read, config, POST, one invalidation, notifications. */
export const useDischargePatient = () => {
  const queryClient = useQueryClient();
  const { practitioner } = useActivePractitioner();
  const { t } = useTranslation();
  const { notify, notifyFailure } = useAdtNotify();
  const { clearSelectedBed } = useSelectedTargetBed();
  const running = useRef(false);

  const mutation = useMutation<DischargeOutcome, Error, DischargeInput>({
    mutationKey: ADT_MUTATION_KEY,
    mutationFn: async (input) => {
      try {
        const deps: DischargeChainDeps = {
          queryClient,
          config: await loadEncounterConfig(queryClient),
          practitionerUuid: practitioner?.uuid ?? '',
        };
        return await runDischargeChain(input, deps);
      } catch (error) {
        notifyFailure(
          error,
          DISCH_TITLE_KEYS.error,
          'INPATIENT_DISCH_ERROR_GENERIC',
        );
        throw error;
      }
    },
    onSuccess: async (outcome, input) => {
      if (outcome.kind === 'success' || outcome.kind === 'already-released') {
        await Promise.all(
          getAdtInvalidationKeys({
            patientUuid: input.patientUuid,
            wardUuids: [input.bed.wardUuid],
            bedIds: [input.bed.bedId],
          }).map((queryKey) => queryClient.invalidateQueries({ queryKey })),
        );
      }
      if (outcome.kind === 'success') clearSelectedBed();
      describeDischargeOutcome(outcome, t).forEach(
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
