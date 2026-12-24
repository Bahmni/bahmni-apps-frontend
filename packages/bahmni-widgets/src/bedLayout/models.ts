import type { BedTagMapResponse } from '@bahmni/services';

export type BedStatus = 'AVAILABLE' | 'OCCUPIED';

/** The patient shown on a bed of the layout. */
export interface BedLayoutPatient {
  uuid: string;
  identifier: string | null;
  name: string | null;
  gender: string | null;
  age: number | null;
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
  bedTagMaps: BedTagMapResponse[];
  patient: BedLayoutPatient | null;
  occupantCount: number;
}

export interface BedLayoutRoom {
  name: string;
  totalBeds: number;
  availableBeds: number;
  occupiedBeds: number;
  /** Includes empty cells (input of the grid builder). */
  beds: BedLayoutItem[];
}

export interface BedGridCell {
  rowNumber: number;
  columnNumber: number;
  isEmpty: boolean;
  isAvailable: boolean;
  /** `null` when the cell is empty. */
  bed: BedLayoutItem | null;
}

/** Rows of cells in physical order; empty cells keep the columns aligned. */
export type BedGridRows = BedGridCell[][];

/** One row of the room patient list: the columns of the server's SQL result. */
export type BedListRow = Record<string, string | number | null>;

export interface BedListSort {
  /** Raw column heading (alias) as returned by the SQL handler. */
  key: string;
  direction: 'ASC' | 'DESC';
}

/** What the list currently shows, handed to the print slot: rows in the DISPLAYED order. */
export interface BedPrintContext {
  room: BedLayoutRoom;
  wardName: string;
  headings: string[];
  rows: BedListRow[];
}

export type BedViewMode = 'grid' | 'list';
