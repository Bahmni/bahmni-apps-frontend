import type {
  BedGridCell,
  BedGridRows,
  BedLayoutItem,
  BedLayoutRoom,
} from '@bahmni/widgets';

export type { BedStatus } from '@bahmni/widgets';

export interface AdmissionLocationSummary {
  uuid: string;
  name: string;
  totalBeds: number;
  occupiedBeds: number;
}

export type { BedLayoutItem };

/** A room of a ward with its bed layout items (alias of the shared bed layout widget type). */
export type Room = BedLayoutRoom;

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

/** One cell of the bed grid (alias of the shared bed layout widget type). */
export type BedCell = BedGridCell;

export type BedGrid = BedGridRows;
