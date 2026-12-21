import type { RoomPatientList, TableRow } from '../../types/wardList';
import { getTableHeadings } from '../tableSort';

/** The room patient list: the SQL rows with the headings taken from them. */
export const toRoomPatientList = (rows: TableRow[]): RoomPatientList => ({
  headings: getTableHeadings(rows),
  rows,
});
