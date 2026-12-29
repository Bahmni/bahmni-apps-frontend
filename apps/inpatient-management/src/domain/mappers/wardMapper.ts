import type {
  AdmissionLocationDetailResponse,
  AdmissionLocationEntryResponse,
  BedLayoutResponse,
  LayoutPatientResponse,
} from '@bahmni/services';
import type { PatientRef } from '../../types/bed';
import type {
  AdmissionLocationLayout,
  AdmissionLocationSummary,
  BedLayoutItem,
} from '../../types/ward';
import { normaliseBedStatus } from '../bedStatus';

export const toLayoutPatientRef = (raw: LayoutPatientResponse): PatientRef => {
  const preferredName = raw.person?.preferredName;
  const name = [preferredName?.givenName, preferredName?.familyName]
    .filter(Boolean)
    .join(' ');
  return {
    uuid: raw.uuid,
    identifier: raw.identifiers?.[0]?.identifier ?? null,
    name: name || null,
    gender: raw.person?.gender ?? null,
    age: raw.person?.age ?? null,
  };
};

export const toBedLayoutItem = (raw: BedLayoutResponse): BedLayoutItem => {
  const bedId = raw.bedId ?? null;
  return {
    rowNumber: raw.rowNumber ?? 1,
    columnNumber: raw.columnNumber ?? 1,
    bedId,
    bedUuid: raw.bedUuid ?? null,
    bedNumber: raw.bedNumber ?? null,
    status: normaliseBedStatus(raw.status, bedId),
    roomName: raw.location ?? '',
    bedTypeName: raw.bedType?.displayName ?? null,
    bedTagMaps: raw.bedTagMaps ?? [],
    patient: raw.patients?.[0] ? toLayoutPatientRef(raw.patients[0]) : null,
    occupantCount: raw.patients?.length ?? 0,
  };
};

/** The wards with their bed counts; entries without a ward are skipped, a missing name falls back to the display. */
export const toAdmissionLocationSummaries = (
  entries: AdmissionLocationEntryResponse[],
): AdmissionLocationSummary[] =>
  entries.flatMap(({ ward, totalBeds, occupiedBeds }) =>
    ward
      ? [
          {
            uuid: ward.uuid,
            name: ward.name ?? ward.display ?? '',
            totalBeds: totalBeds ?? 0,
            occupiedBeds: occupiedBeds ?? 0,
          },
        ]
      : [],
  );

/** The ward with the totals of the detail response and its mapped bed layout. */
export const toAdmissionLocationLayout = (
  raw: AdmissionLocationDetailResponse,
  wardUuid: string,
): AdmissionLocationLayout => ({
  uuid: raw.ward?.uuid ?? wardUuid,
  name: raw.ward?.name ?? raw.ward?.display ?? '',
  totalBeds: raw.totalBeds ?? 0,
  occupiedBeds: raw.occupiedBeds ?? 0,
  bedLayouts: (raw.bedLayouts ?? []).map(toBedLayoutItem),
});
