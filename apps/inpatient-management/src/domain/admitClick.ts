import type { EncounterConfig } from '../services/encounterConfig/models';
import type { VisitSummary } from '../services/visit/models';
import {
  hasVisitConflict,
  resolveAdmitBranch,
  type AdmitDecision,
} from './admitBranch';
import { checkAdmitConfig, type AdmitConfigCode } from './admitRequest';

export type AdmitClickPlan =
  | { kind: 'config-error'; code: AdmitConfigCode }
  | { kind: 'open'; decision: AdmitDecision };

/** What a click on Admit does: a configuration error that opens nothing (FR-ADMIT-008), or the first dialog (FR-ADMIT-009). */
export const planAdmitClick = (input: {
  config: EncounterConfig;
  defaultVisitName: string | null;
  visitSummary: VisitSummary | null;
  hideStartNewVisitPopUp: boolean;
  autoConvert: boolean;
}): AdmitClickPlan => {
  const { config, defaultVisitName, visitSummary } = input;
  const code = checkAdmitConfig({ config, defaultVisitName });
  if (code !== null) return { kind: 'config-error', code };
  return {
    kind: 'open',
    decision: resolveAdmitBranch({
      conflict: hasVisitConflict(visitSummary, defaultVisitName),
      hideStartNewVisitPopUp: input.hideStartNewVisitPopUp,
      autoConvert: input.autoConvert,
    }),
  };
};
