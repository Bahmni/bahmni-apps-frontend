import type { AdtEncounterRequest } from '@bahmni/services';
import { TRANSFER_ENCOUNTER_TYPE } from '../constants/transferDischarge';
import type { EncounterConfig } from '../types/encounterConfig';
import type { NoteConcept } from './admitRequest';
import { getEncounterTypeUuid, getVisitTypeUuid } from './encounterConfig';

export type TransferConfigCode =
  | 'ENCOUNTER_TYPE_MISSING'
  | 'VISIT_TYPE_UNKNOWN';

export type TransferConfigResolution =
  | { ok: true; uuid: string }
  | { ok: false; code: TransferConfigCode };

/** The TRANSFER encounter type uuid, or the code that stops the chain before any POST (FR-XFER-004 step 2). */
export const resolveTransferEncounterType = (
  config: EncounterConfig,
): TransferConfigResolution => {
  const uuid = getEncounterTypeUuid(config, TRANSFER_ENCOUNTER_TYPE);
  return uuid === null
    ? { ok: false, code: 'ENCOUNTER_TYPE_MISSING' }
    : { ok: true, uuid };
};

/** The type of the open visit, never `null`: an unknown name stops the chain (FR-XFER-008, DEF-XFER-13). */
export const resolveTransferVisitTypeUuid = (
  config: EncounterConfig,
  visitTypeName: string,
): TransferConfigResolution => {
  const uuid = getVisitTypeUuid(config, visitTypeName);
  return uuid === null
    ? { ok: false, code: 'VISIT_TYPE_UNKNOWN' }
    : { ok: true, uuid };
};

/** The body of `bahmnicore/bahmniencounter` for a transfer: at most one note, one provider; throws without a practitioner. */
export const buildTransferRequest = (input: {
  patientUuid: string;
  encounterTypeUuid: string;
  visitTypeUuid: string;
  noteConcept: NoteConcept | null;
  noteText: string;
  locationUuid: string;
  practitionerUuid: string;
}): AdtEncounterRequest => {
  if (!input.practitionerUuid) {
    throw new Error('A transfer needs the uuid of the active practitioner');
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
