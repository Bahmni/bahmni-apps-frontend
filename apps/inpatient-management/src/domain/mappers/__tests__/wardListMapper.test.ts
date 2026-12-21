import type { TableRow } from '../../../types/wardList';
import { toRoomPatientList } from '../wardListMapper';

describe('toRoomPatientList', () => {
  it('FR-DATA-016: takes the headings from the rows and keeps the rows', () => {
    const rows: TableRow[] = [{ Bed: 'G1', Name: 'Jane' }, { Bed: 'G2' }];

    expect(toRoomPatientList(rows)).toEqual({
      headings: ['Bed', 'Name'],
      rows,
    });
  });
});
