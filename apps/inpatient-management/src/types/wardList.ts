export type TableRow = Record<string, string | number | null>;

export type SortDirection = 'asc' | 'desc';

export interface RoomPatientList {
  headings: string[];
  rows: TableRow[];
}
