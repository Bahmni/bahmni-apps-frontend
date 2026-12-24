import { useTranslation } from '@bahmni/services';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, type Dispatch } from 'react';
import { ADMIT_CONFIG_ERROR_KEYS } from '../constants/admit';
import { planAdmitClick } from '../domain/admitClick';
import {
  toBedSnapshot,
  type AdmitFlowEvent,
  type AdmitFlowState,
} from '../domain/admitFlow';
import { useInpatientConfig } from '../providers/inpatientConfig';
import { loadEncounterConfig } from '../services/loadEncounterConfig';
import type { VisitSummary } from '../types/visit';
import { useAdmitNotify } from './useAdmitNotify';
import { useAdtPending } from './useAdtPending';
import { useSelectedTargetBed } from './useSelectedTargetBed';

/**
 * The click on Admit (FR-ADMIT-004, 008, 009, 038): ignored while busy; a defensive error without a bed; waits for the
 * encounter configuration before judging it; then snapshots the bed and opens the first dialog.
 */
export const useAdmitClick = (
  state: AdmitFlowState,
  dispatch: Dispatch<AdmitFlowEvent>,
  visitSummary: VisitSummary | null,
) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { inpatientConfig } = useInpatientConfig();
  const { selectedBed } = useSelectedTargetBed();
  const { notifyError, notifyFailure } = useAdmitNotify();
  const adtPending = useAdtPending();
  const checking = useRef(false);

  /** Judges the configuration (waiting for it while it loads) and opens the first dialog or raises the config error. */
  const judge = useCallback(
    async (bed: NonNullable<typeof selectedBed>) => {
      const plan = planAdmitClick({
        // The configuration may still be loading: wait for it instead of reporting a false config error.
        config: await loadEncounterConfig(queryClient),
        defaultVisitName: inpatientConfig?.defaultVisitType ?? null,
        visitSummary,
        hideStartNewVisitPopUp: !!inpatientConfig?.hideStartNewVisitPopUp,
        autoConvert: !!inpatientConfig?.enableAutoConvertToIPDVisit,
      });
      if (plan.kind === 'config-error') {
        notifyError(t(ADMIT_CONFIG_ERROR_KEYS[plan.code]));
      } else {
        dispatch({
          type: 'click',
          bed: toBedSnapshot(bed),
          decision: plan.decision,
        });
      }
    },
    [dispatch, inpatientConfig, notifyError, queryClient, t, visitSummary],
  );

  return useCallback(async () => {
    if (checking.current || adtPending || state.step !== 'idle') return;
    if (selectedBed === null) {
      notifyError(t('SELECT_BED_TO_ADMIT_PATIENT_DEFAULT_MESSAGE'));
      return;
    }
    checking.current = true;
    try {
      await judge(selectedBed);
    } catch (error) {
      notifyFailure(error);
    } finally {
      checking.current = false;
    }
  }, [
    adtPending,
    judge,
    notifyError,
    notifyFailure,
    selectedBed,
    state.step,
    t,
  ]);
};
