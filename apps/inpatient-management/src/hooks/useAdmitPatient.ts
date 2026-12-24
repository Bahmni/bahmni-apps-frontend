import { useActivePractitioner } from '@bahmni/widgets';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import { ADT_MUTATION_KEY } from '../constants/admit';
import { useInpatientConfig } from '../providers/inpatientConfig';
import {
  runAdmitChain,
  runRetryChain,
  type AdmitChainDeps,
  type AdmitChainInput,
  type AdmitOutcome,
} from '../services/admitChain';
import { loadEncounterConfig } from '../services/loadEncounterConfig';
import { useAdmitNotify } from './useAdmitNotify';
import { useAdmitOutcome } from './useAdmitOutcome';

/**
 * The admit chain as ONE mutation (FR-ADMIT-012): it owns the single pending state, the invalidation set and the
 * notifications of every outcome. It calls services directly, never `useAssignBed`.
 */
export const useAdmitPatient = () => {
  const queryClient = useQueryClient();
  const { practitioner } = useActivePractitioner();
  const { inpatientConfig } = useInpatientConfig();
  const { notifyFailure } = useAdmitNotify();
  const handleOutcome = useAdmitOutcome();
  const running = useRef(false);

  const mutation = useMutation<AdmitOutcome, Error, AdmitChainInput>({
    mutationKey: ADT_MUTATION_KEY,
    // The failure is announced here, before the mutation rejects: the caller never sees an unannounced failure.
    mutationFn: async (input) => {
      try {
        const deps: AdmitChainDeps = {
          queryClient,
          config: await loadEncounterConfig(queryClient),
          defaultVisitName: inpatientConfig?.defaultVisitType ?? null,
          practitionerUuid: practitioner?.uuid ?? '',
        };
        return input.mode === 'admit'
          ? await runAdmitChain(input, deps)
          : await runRetryChain(input.pending, deps);
      } catch (error) {
        notifyFailure(error);
        throw error;
      }
    },
    onSuccess: handleOutcome,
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
