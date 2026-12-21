export type { AssignBedRequest } from '@bahmni/services';

export interface PatientRef {
  uuid: string;
  identifier: string | null;
  name: string | null;
  gender: string | null;
  age: number | null;
}

export interface BedDetails {
  bedId: number;
  bedNumber: string;
  bedTypeName: string | null;
  roomName: string | null;
  wardUuid: string | null;
  wardName: string | null;
  physicalLocationUuid: string | null;
  patients: PatientRef[];
}

/** ADT notes observation; defined once and imported by specs 006 and 007. */
export interface AdtNotesObservation {
  concept: { uuid: string; name: string; dataType: string };
  value: string;
  groupMembers: [];
}
