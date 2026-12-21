import type {
  AdtDischargeRequest,
  AdtEncounterRequest,
  AdtEncounterResponse,
} from '@bahmni/services';
import type { AdmitResponse } from '../../types/adtEncounter';

/** The encounter, visit and patient uuids of a saved ADT encounter; rejects without an encounter uuid so no bed is assigned under an unknown encounter. */
export const toAdmitResponse = (
  raw: AdtEncounterResponse,
  body: AdtEncounterRequest,
): AdmitResponse => {
  if (!raw.encounterUuid) {
    throw new Error('The server answered without an encounter uuid');
  }
  return {
    encounterUuid: raw.encounterUuid,
    visitUuid: raw.visitUuid ?? '',
    patientUuid: raw.patientUuid ?? body.patientUuid,
  };
};

/** The uuids of a saved DISCHARGE encounter; rejects without an encounter uuid so no success is claimed. */
export const toDischargeResponse = (
  raw: AdtEncounterResponse,
  body: AdtDischargeRequest,
): AdmitResponse => {
  if (!raw.encounterUuid) {
    throw new Error('The server answered without an encounter uuid');
  }
  return {
    encounterUuid: raw.encounterUuid,
    visitUuid: raw.visitUuid ?? '',
    patientUuid: raw.patientUuid ?? body.patientUuid,
  };
};
