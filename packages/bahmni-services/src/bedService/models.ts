/** Response shapes of `beds` (default or full representation); fields may be absent. */
export interface BedPatientResponse {
  uuid: string;
  display?: string | null;
  identifiers?: Array<{ identifier?: string | null }> | null;
  person?: {
    gender?: string | null;
    age?: number | null;
    display?: string | null;
  } | null;
}

export interface BedResponse {
  bedId: number;
  bedNumber: string;
  bedType?: { displayName?: string | null; name?: string | null } | null;
  physicalLocation?: {
    uuid?: string | null;
    name?: string | null;
    parentLocation?: { uuid?: string | null; display?: string | null } | null;
  } | null;
  patients?: BedPatientResponse[] | null;
}

export interface BedListResponse {
  results?: BedResponse[];
}

/** Body of `POST beds/{id}`. */
export interface AssignBedRequest {
  patientUuid: string;
  encounterUuid: string;
}
