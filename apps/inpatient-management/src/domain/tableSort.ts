import type { SortDirection, TableRow } from '../services/wardList/models';

/** Column headings of a SQL result: the keys of its first row (FR-DATA-016). */
export const getTableHeadings = (rows: TableRow[]): string[] =>
  rows.length > 0 ? Object.keys(rows[0]) : [];

/**
 * Orders two cell values like the legacy `_.sortBy`: numbers numerically, strings by code point.
 * Falsy values go after non-falsy ones in BOTH directions; `desc` reverses only the non-empty block (FR-DATA-037).
 */
export const compareTableValues = (
  a: unknown,
  b: unknown,
  direction: SortDirection,
): number => {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const ascending = a < b ? -1 : a > b ? 1 : 0;
  return direction === 'desc' ? -ascending : ascending;
};

/** Stable sorted copy of the rows by one column; the input is not mutated (FR-DATA-017). */
export const sortTableRows = (
  rows: TableRow[],
  column: string,
  direction: SortDirection,
): TableRow[] =>
  rows
    .map((row, index) => ({ row, index }))
    .sort(
      (a, b) =>
        compareTableValues(a.row[column], b.row[column], direction) ||
        a.index - b.index,
    )
    .map(({ row }) => row);

export interface TableSort {
  column: string;
  direction: SortDirection;
}

/**
 * Next sort after a click on a column header: a new column starts ascending, the same column flips
 * (direction is per column, FIX of the shared `reverseSort`, DEF-DATA-11).
 */
export const nextTableSort = (
  current: TableSort | null,
  clickedColumn: string,
): TableSort =>
  current?.column === clickedColumn
    ? {
        column: clickedColumn,
        direction: current.direction === 'asc' ? 'desc' : 'asc',
      }
    : { column: clickedColumn, direction: 'asc' };
