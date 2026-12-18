import type { PatientRef } from '../bed/models';
import type { BedTagMap } from '../bedTag/models';

export type BedStatus = 'AVAILABLE' | 'OCCUPIED';

export interface AdmissionLocationSummary {
  uuid: string;
  name: string;
  totalBeds: number;
  occupiedBeds: number;
}

export interface BedLayoutItem {
  rowNumber: number;
  columnNumber: number;
  /** `null` is an empty layout cell. */
  bedId: number | null;
  bedUuid: string | null;
  bedNumber: string | null;
  status: BedStatus | null;
  /** The raw layout `location`. */
  roomName: string;
  bedTypeName: string | null;
  bedTagMaps: BedTagMap[];
  patient: PatientRef | null;
  occupantCount: number;
}

export interface Room {
  name: string;
  totalBeds: number;
  availableBeds: number;
  occupiedBeds: number;
  /** Includes empty cells (input of the grid builder). */
  beds: BedLayoutItem[];
}

/** What `getAdmissionLocationDetail` returns: the DETAIL totals and the mapped layout items. */
export interface AdmissionLocationLayout {
  uuid: string;
  name: string;
  totalBeds: number;
  occupiedBeds: number;
  bedLayouts: BedLayoutItem[];
}

/** The layout grouped into rooms; built from the layout by `buildAdmissionLocationDetail` (FR-DATA-032). */
export interface AdmissionLocationDetail {
  uuid: string;
  name: string;
  totalBeds: number;
  occupiedBeds: number;
  rooms: Room[];
}

export interface BedCell {
  rowNumber: number;
  columnNumber: number;
  isEmpty: boolean;
  isAvailable: boolean;
  /** `null` when the cell is empty. */
  bed: BedLayoutItem | null;
}

export type BedGrid = BedCell[][];

/** Raw shapes (private to the service folder; every field may be missing, B-03). */
export interface RawLayoutPatient {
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

export interface RawBedLayout {
  rowNumber?: number | null;
  columnNumber?: number | null;
  bedNumber?: string | null;
  bedId?: number | null;
  bedUuid?: string | null;
  status?: string | null;
  location?: string | null;
  bedType?: { displayName?: string | null } | null;
  bedTagMaps?: BedTagMap[] | null;
  patients?: RawLayoutPatient[] | null;
}

export interface RawAdmissionLocationDetail {
  ward?: { uuid: string; name?: string | null; display?: string | null };
  totalBeds?: number | null;
  occupiedBeds?: number | null;
  bedLayouts?: RawBedLayout[] | null;
}

export interface RawAdmissionLocationList {
  results?: Array<{
    ward?: { uuid: string; name?: string | null; display?: string | null };
    totalBeds?: number | null;
    occupiedBeds?: number | null;
  }>;
  links?: Array<{ rel: string; uri: string }>;
}
