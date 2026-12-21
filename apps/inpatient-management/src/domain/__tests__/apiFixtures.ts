import type {
  AdmissionLocationDetailResponse,
  AdmissionLocationEntryResponse,
  BedLayoutResponse,
  BedPatientResponse,
  BedResponse,
} from '@bahmni/services';
import type { BedDetails, PatientRef } from '../../types/bed';
import type {
  AdmissionLocationLayout,
  AdmissionLocationSummary,
  BedLayoutItem,
} from '../../types/ward';

/** API-shaped answers for the mocked `@bahmni/services` clients, built from the view models the tests describe. */
export const toWardEntries = (
  wards: AdmissionLocationSummary[],
): AdmissionLocationEntryResponse[] =>
  wards.map(({ uuid, name, totalBeds, occupiedBeds }) => ({
    ward: { uuid, name },
    totalBeds,
    occupiedBeds,
  }));

const toLayoutPatient = (patient: PatientRef) => ({
  uuid: patient.uuid,
  identifiers: patient.identifier ? [{ identifier: patient.identifier }] : [],
  person: {
    gender: patient.gender,
    age: patient.age,
    preferredName: { givenName: patient.name, familyName: null },
  },
});

const toBedLayoutResponse = (item: BedLayoutItem): BedLayoutResponse => ({
  rowNumber: item.rowNumber,
  columnNumber: item.columnNumber,
  bedId: item.bedId,
  bedUuid: item.bedUuid,
  bedNumber: item.bedNumber,
  status: item.status,
  location: item.roomName,
  bedType: item.bedTypeName ? { displayName: item.bedTypeName } : null,
  bedTagMaps: item.bedTagMaps,
  patients: Array.from({ length: item.occupantCount }, (_, index) =>
    toLayoutPatient(
      index === 0 && item.patient
        ? item.patient
        : {
            uuid: `occupant-${index}`,
            identifier: null,
            name: null,
            gender: null,
            age: null,
          },
    ),
  ),
});

export const toDetailResponse = (
  layout: AdmissionLocationLayout,
): AdmissionLocationDetailResponse => ({
  ward: { uuid: layout.uuid, name: layout.name },
  totalBeds: layout.totalBeds,
  occupiedBeds: layout.occupiedBeds,
  bedLayouts: layout.bedLayouts.map(toBedLayoutResponse),
});

const toBedPatient = (patient: PatientRef): BedPatientResponse => ({
  uuid: patient.uuid,
  display:
    patient.identifier && patient.name
      ? `${patient.identifier} - ${patient.name}`
      : patient.name,
  identifiers: patient.identifier ? [{ identifier: patient.identifier }] : [],
  person: { gender: patient.gender, age: patient.age },
});

export const toBedResponse = (bed: BedDetails): BedResponse => ({
  bedId: bed.bedId,
  bedNumber: bed.bedNumber,
  bedType: bed.bedTypeName ? { displayName: bed.bedTypeName } : null,
  physicalLocation: {
    uuid: bed.physicalLocationUuid,
    name: bed.roomName,
    parentLocation: { uuid: bed.wardUuid, display: bed.wardName },
  },
  patients: bed.patients.map(toBedPatient),
});
