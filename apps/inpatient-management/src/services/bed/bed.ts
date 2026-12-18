import { get, post } from '@bahmni/services';
import { FULL_REPRESENTATION } from '../../constants/data';
import {
  getNameFromDisplay,
  getOccupantIdentifier,
} from '../../domain/occupant';
import { BED_DETAILS_FROM_VISIT_SEARCH, BEDS_URL, bedUrl } from './constants';
import type {
  AssignBedRequest,
  BedDetails,
  PatientRef,
  RawBedDetails,
  RawBedList,
  RawBedPatient,
} from './models';

const toPatientRef = (raw: RawBedPatient): PatientRef => ({
  uuid: raw.uuid,
  identifier: getOccupantIdentifier({
    identifier: raw.identifiers?.[0]?.identifier,
    display: raw.display ?? undefined,
  }),
  name: getNameFromDisplay(raw.display),
  gender: raw.person?.gender ?? null,
  age: raw.person?.age ?? null,
});

const toBedDetails = (raw: RawBedDetails): BedDetails => ({
  bedId: raw.bedId,
  bedNumber: raw.bedNumber,
  bedTypeName: raw.bedType?.displayName ?? raw.bedType?.name ?? null,
  roomName: raw.physicalLocation?.name ?? null,
  wardUuid: raw.physicalLocation?.parentLocation?.uuid ?? null,
  wardName: raw.physicalLocation?.parentLocation?.display ?? null,
  physicalLocationUuid: raw.physicalLocation?.uuid ?? null,
  patients: (raw.patients ?? []).map(toPatientRef),
});

/** GET beds/{bedId}: one bed by its NUMERIC id (a uuid makes the server answer 500). */
export const getBedDetails = async (bedId: number): Promise<BedDetails> =>
  toBedDetails(await get<RawBedDetails>(bedUrl(bedId)));

/** GET beds?patientUuid=: the bed of a patient (of one visit when given), or `null` when there is none. */
export const getBedByPatient = async (
  patientUuid: string,
  visitUuid?: string,
): Promise<BedDetails | null> => {
  const { results } = await get<RawBedList>(BEDS_URL, {
    params: {
      patientUuid,
      v: FULL_REPRESENTATION,
      ...(visitUuid && { visitUuid, s: BED_DETAILS_FROM_VISIT_SEARCH }),
    },
  });
  return results?.[0] ? toBedDetails(results[0]) : null;
};

/** POST beds/{bedId}: assigns the bed to a patient under an encounter; rejects before any request without one. */
export const assignBedToPatient = async ({
  bedId,
  patientUuid,
  encounterUuid,
}: { bedId: number } & AssignBedRequest): Promise<BedDetails> => {
  if (!encounterUuid) {
    throw new Error('A bed cannot be assigned without an encounter uuid');
  }
  const body: AssignBedRequest = { patientUuid, encounterUuid };
  return toBedDetails(await post<RawBedDetails>(bedUrl(bedId), body));
};
