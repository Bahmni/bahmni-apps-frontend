import type {
  AdtDischargeRequest,
  AdtEncounterRequest,
  AdtEncounterResponse,
} from '@bahmni/services';
import type { AdmitResponse, DischargeResult } from '../../types/adtEncounter';

/** The uuids a chain needs of a saved ADT encounter; rejects without an encounter uuid so no bed is assigned and no success claimed under an unknown encounter. */
const toEncounterUuids = (
  raw: AdtEncounterResponse,
  body: Pick<AdtEncounterRequest, 'patientUuid'>,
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

/** The encounter, visit and patient uuids of a saved ADMISSION or TRANSFER encounter. */
export const toAdmitResponse = (
  raw: AdtEncounterResponse,
  body: AdtEncounterRequest,
): AdmitResponse => toEncounterUuids(raw, body);

/** The uuids of a saved DISCHARGE encounter. */
export const toDischargeResponse = (
  raw: AdtEncounterResponse,
  body: AdtDischargeRequest,
): DischargeResult => toEncounterUuids(raw, body);
