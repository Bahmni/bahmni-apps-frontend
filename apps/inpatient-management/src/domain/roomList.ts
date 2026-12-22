import type { BedListSort } from '@bahmni/widgets';
import type { TableRow, SortDirection } from '../types/wardList';
import { sortTableRows } from './tableSort';

/** The rows in the order the table shows them: the server order without a sort (FR-BED-039). */
export const getDisplayedRows = (
  rows: TableRow[],
  sort: BedListSort | null,
): TableRow[] => {
  if (sort === null) {
    return rows;
  }
  const direction: SortDirection = sort.direction === 'DESC' ? 'desc' : 'asc';
  return sortTableRows(rows, sort.key, direction);
};
