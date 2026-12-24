import { useTranslation } from '@bahmni/services';
import { useQueryClient } from '@tanstack/react-query';
import { getAdtInvalidationKeys } from '../constants/queryKeys';
import { describeAdmitOutcome, targetOf } from '../domain/admitOutcome';
import { useInpatientConfig } from '../providers/inpatientConfig';
import type { AdmitChainInput, AdmitOutcome } from '../services/admitChain';
import { useAdmitNotify } from './useAdmitNotify';
import { useSelectedTargetBed } from './useSelectedTargetBed';

/**
 * What happens when the chain returns an outcome: the ADT key set is invalidated once (not for a config error, nothing
 * was written), the selection is cleared when the bed was assigned or refused, and the notifications are raised.
 */
export const useAdmitOutcome = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { inpatientConfig } = useInpatientConfig();
  const { clearSelectedBed } = useSelectedTargetBed();
  const { notify } = useAdmitNotify();

  return async (outcome: AdmitOutcome, input: AdmitChainInput) => {
    if (outcome.kind !== 'config-error') {
      const target = targetOf(input);
      await Promise.all(
        getAdtInvalidationKeys({
          patientUuid: target.patientUuid,
          wardUuids: [target.wardUuid],
          bedIds: [target.bedId],
        }).map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      if (outcome.kind !== 'partial') clearSelectedBed();
    }
    describeAdmitOutcome(
      outcome,
      input,
      inpatientConfig?.defaultVisitType,
      t,
    ).forEach(({ type, titleKey, message }) => notify(type, titleKey, message));
  };
};
