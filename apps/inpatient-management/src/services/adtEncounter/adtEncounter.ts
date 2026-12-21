import { post } from '@bahmni/services';
import { END_VISIT_AND_ENCOUNTER_URL, ENCOUNTER_URL } from './constants';
import type { AdmitRequest, AdmitResponse, RawAdmitResponse } from './models';

const toAdmitResponse = (
  raw: RawAdmitResponse,
  body: AdmitRequest,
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

/** POST bahmnicore/bahmniencounter: saves the ADMISSION encounter (the shared encounter service is FHIR-only). */
export const createAdmissionEncounter = async (
  body: AdmitRequest,
): Promise<AdmitResponse> =>
  toAdmitResponse(await post<RawAdmitResponse>(ENCOUNTER_URL, body), body);

/** POST bahmnicore/visit/endVisitAndCreateEncounter: ends the old visit and saves the encounter in one transaction. */
export const endVisitAndCreateEncounter = async (
  visitUuid: string,
  body: AdmitRequest,
): Promise<AdmitResponse> =>
  toAdmitResponse(
    await post<RawAdmitResponse>(END_VISIT_AND_ENCOUNTER_URL, body, {
      params: { visitUuid },
    }),
    body,
  );
