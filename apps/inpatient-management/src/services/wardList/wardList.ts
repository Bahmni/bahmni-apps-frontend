import { get } from '@bahmni/services';
import { FULL_REPRESENTATION, SQL_URL } from '../../constants/data';
import { getTableHeadings } from '../../domain/tableSort';
import type { RoomPatientList, TableRow } from './models';

/** GET bahmnicore/sql: the patients of a room through the configured site SQL handler, with headings from its rows. */
export const getRoomPatientList = async ({
  handler,
  roomName,
}: {
  handler: string;
  roomName: string;
}): Promise<RoomPatientList> => {
  const rows = await get<TableRow[]>(SQL_URL, {
    params: {
      q: handler,
      v: FULL_REPRESENTATION,
      location_name: roomName,
    },
  });
  return { headings: getTableHeadings(rows), rows };
};
