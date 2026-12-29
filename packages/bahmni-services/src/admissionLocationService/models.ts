import type { BedTagMapResponse } from '../bedTagService';

/** Response shapes of `admissionLocation`; every field may be missing as the backend may omit it. */
export interface AdmissionLocationWardResponse {
  uuid: string;
  name?: string | null;
  display?: string | null;
}

/** One entry of the paged `admissionLocation/` list. */
export interface AdmissionLocationEntryResponse {
  ward?: AdmissionLocationWardResponse;
  totalBeds?: number | null;
  occupiedBeds?: number | null;
}

export interface LayoutPatientResponse {
  uuid: string;
  person?: {
    gender?: string | null;
    age?: number | null;
    preferredName?: {
      givenName?: string | null;
      familyName?: string | null;
    } | null;
  } | null;
  identifiers?: Array<{ identifier?: string | null }> | null;
}

export interface BedLayoutResponse {
  rowNumber?: number | null;
  columnNumber?: number | null;
  bedNumber?: string | null;
  bedId?: number | null;
  bedUuid?: string | null;
  status?: string | null;
  location?: string | null;
  bedType?: { displayName?: string | null } | null;
  bedTagMaps?: BedTagMapResponse[] | null;
  patients?: LayoutPatientResponse[] | null;
}

/** Response of `admissionLocation/{wardUuid}?v=full`. */
export interface AdmissionLocationDetailResponse {
  ward?: AdmissionLocationWardResponse;
  totalBeds?: number | null;
  occupiedBeds?: number | null;
  bedLayouts?: BedLayoutResponse[] | null;
}
