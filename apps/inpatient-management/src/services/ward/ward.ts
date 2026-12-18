import { get } from '@bahmni/services';
import { FULL_REPRESENTATION } from '../../constants/data';
import { normaliseBedStatus } from '../../domain/bedStatus';
import type { PatientRef } from '../bed/models';
import { getAllPages } from '../paging';
import { ADMISSION_LOCATION_LIST_URL, admissionLocationUrl } from './constants';
import type {
  AdmissionLocationLayout,
  AdmissionLocationSummary,
  BedLayoutItem,
  RawAdmissionLocationDetail,
  RawAdmissionLocationList,
  RawBedLayout,
  RawLayoutPatient,
} from './models';

const toPatientRef = (raw: RawLayoutPatient): PatientRef => {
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

const toBedLayoutItem = (raw: RawBedLayout): BedLayoutItem => {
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
    patient: raw.patients?.[0] ? toPatientRef(raw.patients[0]) : null,
    occupantCount: raw.patients?.length ?? 0,
  };
};

type RawWardEntry = NonNullable<RawAdmissionLocationList['results']>[number];

/** GET admissionLocation/ (paged, all pages): the wards with their bed counts. */
export const getAdmissionLocations = async (): Promise<
  AdmissionLocationSummary[]
> => {
  const entries = await getAllPages<RawWardEntry>(ADMISSION_LOCATION_LIST_URL);
  return entries.flatMap(({ ward, totalBeds, occupiedBeds }) =>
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
};

/** GET admissionLocation/{wardUuid}?v=full: the ward with the totals of the detail response and its mapped bed layout. */
export const getAdmissionLocationDetail = async (
  wardUuid: string,
): Promise<AdmissionLocationLayout> => {
  const raw = await get<RawAdmissionLocationDetail>(
    admissionLocationUrl(wardUuid),
    { params: { v: FULL_REPRESENTATION } },
  );
  return {
    uuid: raw.ward?.uuid ?? wardUuid,
    name: raw.ward?.name ?? raw.ward?.display ?? '',
    totalBeds: raw.totalBeds ?? 0,
    occupiedBeds: raw.occupiedBeds ?? 0,
    bedLayouts: (raw.bedLayouts ?? []).map(toBedLayoutItem),
  };
};
