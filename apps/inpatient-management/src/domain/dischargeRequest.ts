import type { AdtDischargeRequest } from '@bahmni/services';
import { DISCHARGE_ENCOUNTER_TYPE } from '../constants/transferDischarge';
import type { EncounterConfig } from '../types/encounterConfig';
import type { NoteConcept } from './admitRequest';
import { getEncounterTypeUuid } from './encounterConfig';

export type DischargeConfigResolution =
  | { ok: true; uuid: string }
  | { ok: false; code: 'ENCOUNTER_TYPE_MISSING' };

/** The DISCHARGE encounter type uuid, or the code that stops the chain before any POST (FR-DISCH-005 step 2). */
export const resolveDischargeEncounterType = (
  config: EncounterConfig,
): DischargeConfigResolution => {
  const uuid = getEncounterTypeUuid(config, DISCHARGE_ENCOUNTER_TYPE);
  return uuid === null
    ? { ok: false, code: 'ENCOUNTER_TYPE_MISSING' }
    : { ok: true, uuid };
};

/** The body of `bahmnicore/discharge`: no visit type, at most one note, one provider; throws without a practitioner. */
export const buildDischargeRequest = (input: {
  patientUuid: string;
  encounterTypeUuid: string;
  noteConcept: NoteConcept | null;
  noteText: string;
  locationUuid: string;
  practitionerUuid: string;
}): AdtDischargeRequest => {
  if (!input.practitionerUuid) {
    throw new Error('A discharge needs the uuid of the active practitioner');
  }
  const value = input.noteText.trim();
  return {
    patientUuid: input.patientUuid,
    encounterTypeUuid: input.encounterTypeUuid,
    observations:
      input.noteConcept && value
        ? [{ concept: input.noteConcept, value, groupMembers: [] }]
        : [],
    locationUuid: input.locationUuid,
    providers: [{ uuid: input.practitionerUuid }],
  };
};
