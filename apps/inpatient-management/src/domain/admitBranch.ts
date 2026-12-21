import type { VisitSummary } from '../services/visit/models';
import { isAdmitted, isDischarged } from './visit';

export type AdmitBranch = 'plain' | 'convert';

export interface AdmitDecision {
  dialog: 'visit-change' | 'summary';
  /** The branch of the Admit Summary; for `visit-change` the user's Yes or Continue answer replaces it. */
  branch: AdmitBranch;
  /** Show the "visit started" notification after the convert has succeeded (never before, DEF-ADMIT-03). */
  infoToastAfterConvert: boolean;
}

/** A visit-type conflict: an open visit whose type name differs from the configured default (FR-ADMIT-008). */
export const hasVisitConflict = (
  visitSummary: VisitSummary | null,
  defaultVisitName: string | null,
): boolean =>
  visitSummary !== null && visitSummary.visitType !== defaultVisitName;

/** The decision table of FR-ADMIT-009: which dialog opens first and which branch a confirmed admit runs. */
export const resolveAdmitBranch = (input: {
  conflict: boolean;
  hideStartNewVisitPopUp: boolean;
  autoConvert: boolean;
}): AdmitDecision => {
  const { conflict, hideStartNewVisitPopUp, autoConvert } = input;
  if (!conflict) {
    return {
      dialog: 'summary',
      branch: 'plain',
      infoToastAfterConvert: false,
    };
  }
  if (hideStartNewVisitPopUp) {
    return {
      dialog: 'summary',
      branch: 'convert',
      infoToastAfterConvert: false,
    };
  }
  if (autoConvert) {
    return {
      dialog: 'summary',
      branch: 'convert',
      infoToastAfterConvert: true,
    };
  }
  return {
    dialog: 'visit-change',
    branch: 'plain',
    infoToastAfterConvert: false,
  };
};

/** The non-blocking note of the Admit Summary for a re-admission (FR-ADMIT-033). */
export const getReadmissionNote = (
  visitSummary: VisitSummary | null,
  patientHasBed: boolean,
): 'discharged' | 'alreadyAdmitted' | null => {
  if (visitSummary === null) return null;
  if (isDischarged(visitSummary)) return 'discharged';
  return isAdmitted(visitSummary) && !patientHasBed ? 'alreadyAdmitted' : null;
};
