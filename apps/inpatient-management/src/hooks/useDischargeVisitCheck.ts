import { useTranslation } from '@bahmni/services';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ADT_MUTATION_KEY } from '../constants/admit';
import { DISCH_TITLE_KEYS } from '../constants/transferDischarge';
import type { VisitCheck } from '../domain/transferTypes';
import { pickAdtVisit } from '../domain/visit';
import { activeVisitsQueryOptions } from '../services/activeVisitsQuery';
import { useAdtNotify } from './useAdtNotify';
import { useVisitLocation } from './useVisitLocation';

/**
 * The click-time fresh visit check of Discharge (FR-DISCH-003): it runs as a mutation under the shared ADT key, so the
 * whole row is pending while it runs. The caller passes the patient captured at click time.
 */
export const useDischargeVisitCheck = () => {
  const queryClient = useQueryClient();
  const { data: visitLocation } = useVisitLocation();
  const { t } = useTranslation();
  const { notify } = useAdtNotify();

  const mutation = useMutation<VisitCheck, Error, string>({
    mutationKey: ADT_MUTATION_KEY,
    mutationFn: async (patientUuid) => {
      try {
        const visits = await queryClient.fetchQuery(
          activeVisitsQueryOptions(patientUuid),
        );
        const visit = pickAdtVisit(visits, visitLocation?.uuid);
        return visit
          ? {
              ok: true,
              visitUuid: visit.uuid,
              visitTypeName: visit.visitTypeName,
            }
          : { ok: false, kind: 'no-active-visit' as const };
      } catch (error) {
        notify(
          'error',
          DISCH_TITLE_KEYS.error,
          t('INPATIENT_DISCH_VISIT_CHECK_FAILED'),
        );
        throw error;
      }
    },
  });

  return mutation;
};
