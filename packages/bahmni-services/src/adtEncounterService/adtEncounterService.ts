import { post } from '../api';
import {
  ADT_ENCOUNTER_URL,
  DISCHARGE_URL,
  END_VISIT_AND_ENCOUNTER_URL,
} from './constants';
import type {
  AdtDischargeRequest,
  AdtEncounterRequest,
  AdtEncounterResponse,
} from './models';

/** POST bahmnicore/bahmniencounter: saves an ADT encounter (the shared encounter service is FHIR-only). */
export const createAdtEncounter = (
  body: AdtEncounterRequest,
): Promise<AdtEncounterResponse> =>
  post<AdtEncounterResponse>(ADT_ENCOUNTER_URL, body);

/** POST bahmnicore/visit/endVisitAndCreateEncounter: ends the given visit and saves the encounter in one transaction. */
export const endVisitAndCreateAdtEncounter = (
  visitUuid: string,
  body: AdtEncounterRequest,
): Promise<AdtEncounterResponse> =>
  post<AdtEncounterResponse>(END_VISIT_AND_ENCOUNTER_URL, body, {
    params: { visitUuid },
  });

/** POST bahmnicore/discharge: releases the bed and saves the DISCHARGE encounter; the server leaves the visit open. */
export const createDischargeEncounter = (
  body: AdtDischargeRequest,
): Promise<AdtEncounterResponse> =>
  post<AdtEncounterResponse>(DISCHARGE_URL, body);
