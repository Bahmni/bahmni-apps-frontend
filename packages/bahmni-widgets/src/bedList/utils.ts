import {
  LIST_COLUMN_PREFIX,
  LIST_HEADING_KEY_PREFIX,
  LIST_ROW_ID_PREFIX,
} from '../bedLayout/constants';
import type { BedListRow } from '../bedLayout/models';

const isWordChar = (char: string): boolean => /[\p{L}\p{N}]/u.test(char);

/**
 * i18n key of a SQL column heading: prefix + alias upper-cased, runs of non-alphanumerics as `_`.
 *
 * Built in one pass instead of two `replace` calls: `^_+|_+$` backtracked on long runs of `_` (Sonar S8786), and a
 * single pass gives the same key.
 */
export const listHeadingKey = (alias: string): string => {
  let key = '';
  for (const char of alias.toUpperCase()) {
    if (isWordChar(char)) {
      key += char;
    } else if (key !== '' && !key.endsWith('_')) {
      key += '_';
    }
  }
  const trimmed = key.endsWith('_') ? key.slice(0, -1) : key;
  return `${LIST_HEADING_KEY_PREFIX}${trimmed}`;
};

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
