import { ADMISSION_ENCOUNTER_TYPE } from '../constants/admit';
import type { AdmitRequest } from '../services/adtEncounter/models';
import type { EncounterConfig } from '../services/encounterConfig/models';
import type { VisitSummary } from '../services/visit/models';
import type { AdmitBranch } from './admitBranch';
import { getEncounterTypeUuid, getVisitTypeUuid } from './encounterConfig';
import { isVisitOpen } from './visit';

export type AdmitConfigCode =
  | 'DEFAULT_VISIT_TYPE_NOT_FOUND'
  | 'DEFAULT_VISIT_TYPE_INVALID'
  | 'ENCOUNTER_TYPE_MISSING'
  | 'VISIT_TYPE_UNKNOWN';

export type VisitTypeResolution =
  | { ok: true; uuid: string }
  | { ok: false; code: AdmitConfigCode };

export interface NoteConcept {
  uuid: string;
  name: string;
  dataType: string;
}

/** The default visit type must be configured and known to the server; checked at the click and again at submit (FR-ADMIT-008). */
export const checkAdmitConfig = (input: {
  config: EncounterConfig;
  defaultVisitName: string | null;
}): Extract<
  AdmitConfigCode,
  'DEFAULT_VISIT_TYPE_NOT_FOUND' | 'DEFAULT_VISIT_TYPE_INVALID'
> | null => {
  const { config, defaultVisitName } = input;
  if (!defaultVisitName) return 'DEFAULT_VISIT_TYPE_NOT_FOUND';
  return getVisitTypeUuid(config, defaultVisitName) === null
    ? 'DEFAULT_VISIT_TYPE_INVALID'
    : null;
};

/** The ADMISSION encounter type uuid, or the code that stops the chain before any POST (FR-ADMIT-012 step 2). */
export const resolveAdmitEncounterType = (
  config: EncounterConfig,
): { ok: true; uuid: string } | { ok: false; code: AdmitConfigCode } => {
  const uuid = getEncounterTypeUuid(config, ADMISSION_ENCOUNTER_TYPE);
  return uuid === null
    ? { ok: false, code: 'ENCOUNTER_TYPE_MISSING' }
    : { ok: true, uuid };
};

/**
 * The visit type uuid of the request (FR-ADMIT-013): a convert and an admit without an open visit use the default
 * type; a plain admit into an open visit uses that visit's own type. Never `null`: an unknown type stops the chain.
 */
export const resolveAdmitVisitTypeUuid = (input: {
  branch: AdmitBranch;
  visitSummary: VisitSummary | null;
  config: EncounterConfig;
  defaultVisitName: string | null;
}): VisitTypeResolution => {
  const { branch, visitSummary, config, defaultVisitName } = input;
  const configError = checkAdmitConfig({ config, defaultVisitName });
  if (configError !== null) return { ok: false, code: configError };

  const hasOpenVisit = visitSummary !== null && isVisitOpen(visitSummary);
  const typeName =
    branch === 'plain' && hasOpenVisit
      ? visitSummary.visitType
      : (defaultVisitName as string);
  const uuid = getVisitTypeUuid(config, typeName);
  return uuid === null
    ? { ok: false, code: 'VISIT_TYPE_UNKNOWN' }
    : { ok: true, uuid };
};

/**
 * The body of `bahmniencounter` and `endVisitAndCreateEncounter` (FR-ADMIT-022): at most one trimmed note
 * observation, the provider as a one-item list. Throws without a practitioner uuid: an empty `providers` is never sent.
 */
export const buildAdmitRequest = (input: {
  patientUuid: string;
  encounterTypeUuid: string;
  visitTypeUuid: string;
  noteConcept: NoteConcept | null;
  noteText: string;
  locationUuid: string;
  practitionerUuid: string;
}): AdmitRequest => {
  if (!input.practitionerUuid) {
    throw new Error('An admission needs the uuid of the active practitioner');
  }
  const value = input.noteText.trim();
  return {
    patientUuid: input.patientUuid,
    encounterTypeUuid: input.encounterTypeUuid,
    visitTypeUuid: input.visitTypeUuid,
    observations:
      input.noteConcept && value
        ? [{ concept: input.noteConcept, value, groupMembers: [] }]
        : [],
    locationUuid: input.locationUuid,
    providers: [{ uuid: input.practitionerUuid }],
  };
};
