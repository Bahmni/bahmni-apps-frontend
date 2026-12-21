import type { BedListSort } from '@bahmni/widgets';
import type { TableRow } from '../types/wardList';
import { sortTableRows } from './tableSort';

/** The rows in the order the table shows them: the server order without a sort (FR-BED-039). */
export const getDisplayedRows = (
  rows: TableRow[],
  sort: BedListSort | null,
): TableRow[] =>
  sort
    ? sortTableRows(rows, sort.key, sort.direction === 'DESC' ? 'desc' : 'asc')
    : rows;
