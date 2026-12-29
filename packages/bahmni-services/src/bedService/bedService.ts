import { get, post } from '../api';
import { FULL_REPRESENTATION } from '../constants/app';
import { BED_DETAILS_FROM_VISIT_SEARCH, BEDS_URL, bedUrl } from './constants';
import type { AssignBedRequest, BedListResponse, BedResponse } from './models';

/** GET beds/{bedId}: one bed by its NUMERIC id (a uuid makes the server answer 500). */
export const getBedById = (bedId: number): Promise<BedResponse> =>
  get<BedResponse>(bedUrl(bedId));

/** GET beds?patientUuid=: the beds of a patient (of one visit when given); an absent result list is empty. */
export const getBedsByPatient = async (
  patientUuid: string,
  visitUuid?: string,
): Promise<BedResponse[]> => {
  const { results } = await get<BedListResponse>(BEDS_URL, {
    params: {
      patientUuid,
      v: FULL_REPRESENTATION,
      ...(visitUuid && { visitUuid, s: BED_DETAILS_FROM_VISIT_SEARCH }),
    },
  });
  return results ?? [];
};

/** POST beds/{bedId}: assigns the bed to a patient under an encounter; rejects before any request without one. */
export const assignBed = async ({
  bedId,
  patientUuid,
  encounterUuid,
}: { bedId: number } & AssignBedRequest): Promise<BedResponse> => {
  if (!encounterUuid) {
    throw new Error('A bed cannot be assigned without an encounter uuid');
  }
  const body: AssignBedRequest = { patientUuid, encounterUuid };
  return post<BedResponse>(bedUrl(bedId), body);
};
