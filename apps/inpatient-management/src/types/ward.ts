import type { PatientRef } from './bed';
import type { BedTagMap } from './bedTag';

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

/** What the ward detail query returns: the DETAIL totals and the mapped layout items. */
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
