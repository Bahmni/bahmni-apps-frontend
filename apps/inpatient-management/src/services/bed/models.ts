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

/** Body of `POST beds/{id}`; defined once and imported by specs 006 and 007. */
export interface AssignBedRequest {
  patientUuid: string;
  encounterUuid: string;
}

/** ADT notes observation; defined once and imported by specs 006 and 007. */
export interface AdtNotesObservation {
  concept: { uuid: string; name: string; dataType: string };
  value: string;
  groupMembers: [];
}

/** Raw default or full representation of a bed (private to the service folder; fields may be absent, B-03). */
export interface RawBedPatient {
  uuid: string;
  display?: string | null;
  identifiers?: Array<{ identifier?: string | null }> | null;
  person?: {
    gender?: string | null;
    age?: number | null;
    display?: string | null;
  } | null;
}

export interface RawBedDetails {
  bedId: number;
  bedNumber: string;
  bedType?: { displayName?: string | null; name?: string | null } | null;
  physicalLocation?: {
    uuid?: string | null;
    name?: string | null;
    parentLocation?: { uuid?: string | null; display?: string | null } | null;
  } | null;
  patients?: RawBedPatient[] | null;
}

export interface RawBedList {
  results?: RawBedDetails[];
}
