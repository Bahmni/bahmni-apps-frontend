import type { BedPatientResponse, BedResponse } from '@bahmni/services';
import type { BedDetails, PatientRef } from '../../types/bed';
import { getNameFromDisplay, getOccupantIdentifier } from '../occupant';

export const toPatientRef = (raw: BedPatientResponse): PatientRef => ({
  uuid: raw.uuid,
  identifier: getOccupantIdentifier({
    identifier: raw.identifiers?.[0]?.identifier,
    display: raw.display ?? undefined,
  }),
  name: getNameFromDisplay(raw.display),
  gender: raw.person?.gender ?? null,
  age: raw.person?.age ?? null,
});

export const toBedDetails = (raw: BedResponse): BedDetails => ({
  bedId: raw.bedId,
  bedNumber: raw.bedNumber,
  bedTypeName: raw.bedType?.displayName ?? raw.bedType?.name ?? null,
  roomName: raw.physicalLocation?.name ?? null,
  wardUuid: raw.physicalLocation?.parentLocation?.uuid ?? null,
  wardName: raw.physicalLocation?.parentLocation?.display ?? null,
  physicalLocationUuid: raw.physicalLocation?.uuid ?? null,
  patients: (raw.patients ?? []).map(toPatientRef),
});

/** The first bed of a patient, or `null` when there is none. */
export const toFirstBedDetails = (beds: BedResponse[]): BedDetails | null =>
  beds[0] ? toBedDetails(beds[0]) : null;
