import {
  LIST_COLUMN_PREFIX,
  LIST_HEADING_KEY_PREFIX,
  LIST_ROW_ID_PREFIX,
} from '../constants/bed';
import type { Room } from '../services/ward/models';
import type { TableRow } from '../services/wardList/models';
import { sortTableRows } from './tableSort';

/** What the list currently shows, handed to the print slot (FR-BED-039): rows in the DISPLAYED order. */
export interface BedPrintContext {
  room: Room;
  wardName: string;
  headings: string[];
  rows: TableRow[];
}

export interface ListSort {
  /** Raw column heading (alias) as returned by the SQL handler. */
  key: string;
  direction: 'ASC' | 'DESC';
}

/** i18n key of a SQL column heading: prefix + alias upper-cased, runs of non-alphanumerics as `_` (FR-BED-038). */
export const listHeadingKey = (alias: string): string =>
  `${LIST_HEADING_KEY_PREFIX}${alias
    .toUpperCase()
    .replace(/[^\p{L}\p{N}]+/gu, '_')
    .replace(/^_+|_+$/g, '')}`;

/** Header key of a column in the table: `col:<heading>`, so a SQL column named `id` cannot collide with the row id. */
export const listColumnKey = (heading: string): string =>
  `${LIST_COLUMN_PREFIX}${heading}`;

/** Raw heading of a `col:<heading>` header key. */
export const headingOfColumnKey = (columnKey: string): string =>
  columnKey.slice(LIST_COLUMN_PREFIX.length);

/** SQL rows as table rows: a synthetic `row-<index>` id and `col:` keys; `null` is shown as empty (FR-BED-015). */
export const toListRows = (
  rows: TableRow[],
  headings: string[],
): Array<{ id: string } & Record<string, string | number>> =>
  rows.map((row, index) => ({
    id: `${LIST_ROW_ID_PREFIX}${index}`,
    ...Object.fromEntries(
      headings.map((heading) => [listColumnKey(heading), row[heading] ?? '']),
    ),
  }));

/** The rows in the order the table shows them: the server order without a sort (FR-BED-039). */
export const getDisplayedRows = (
  rows: TableRow[],
  sort: ListSort | null,
): TableRow[] =>
  sort
    ? sortTableRows(rows, sort.key, sort.direction === 'DESC' ? 'desc' : 'asc')
    : rows;
