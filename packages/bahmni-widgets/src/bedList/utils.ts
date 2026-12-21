import {
  LIST_COLUMN_PREFIX,
  LIST_HEADING_KEY_PREFIX,
  LIST_ROW_ID_PREFIX,
} from '../bedLayout/constants';
import type { BedListRow } from '../bedLayout/models';

/** i18n key of a SQL column heading: prefix + alias upper-cased, runs of non-alphanumerics as `_`. */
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

/** SQL rows as table rows: a synthetic `row-<index>` id and `col:` keys; `null` is shown as empty. */
export const toListRows = (
  rows: BedListRow[],
  headings: string[],
): Array<{ id: string } & Record<string, string | number>> =>
  rows.map((row, index) => ({
    id: `${LIST_ROW_ID_PREFIX}${index}`,
    ...Object.fromEntries(
      headings.map((heading) => [listColumnKey(heading), row[heading] ?? '']),
    ),
  }));
