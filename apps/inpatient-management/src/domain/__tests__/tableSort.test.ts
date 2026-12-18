import type { TableRow } from '../../services/wardList/models';
import { getTableHeadings, nextTableSort, sortTableRows } from '../tableSort';

const ids = (rows: TableRow[]) => rows.map((row) => row.Id);

describe('getTableHeadings', () => {
  it('BM-DATA-31 / BM-DATA-59: headings are the keys of the first row in server order, none for no rows', () => {
    expect(
      getTableHeadings([
        { 'Bed Id': 'G1', Name: 'A', Id: 'IQ100074F', Gender: 'F' },
      ]),
    ).toEqual(['Bed Id', 'Name', 'Id', 'Gender']);
    expect(getTableHeadings([{ Bed: 'G1', Name: 'A' }, { Bed: 'G2' }])).toEqual(
      ['Bed', 'Name'],
    );
    expect(getTableHeadings([])).toEqual([]);
  });
});

describe('sortTableRows', () => {
  const rows: TableRow[] = [{ Id: '3' }, { Id: '' }, { Id: '1' }, { Id: '2' }];

  it('BM-DATA-32: empty values stay last in both directions', () => {
    expect(ids(sortTableRows(rows, 'Id', 'asc'))).toEqual(['1', '2', '3', '']);
    expect(ids(sortTableRows(rows, 'Id', 'desc'))).toEqual(['3', '2', '1', '']);
  });

  it('BM-DATA-59: legacy ids sort ascending then descending; the input is not mutated', () => {
    const legacy: TableRow[] = [
      { Id: 'IQ100074F' },
      { Id: 'IQ100114F' },
      { Id: 'IQ100112F' },
      { Id: 'IQ100113F' },
    ];

    expect(ids(sortTableRows(legacy, 'Id', 'asc'))).toEqual([
      'IQ100074F',
      'IQ100112F',
      'IQ100113F',
      'IQ100114F',
    ]);
    expect(ids(sortTableRows(legacy, 'Id', 'desc'))[0]).toBe('IQ100114F');
    expect(ids(legacy)[0]).toBe('IQ100074F');
  });

  it('FR-DATA-017: numbers sort numerically, equal and empty values keep their original order', () => {
    const mixed: TableRow[] = [
      { Id: 10, Tag: 'a' },
      { Id: 9, Tag: 'b' },
      { Id: null, Tag: 'c' },
      { Id: 0, Tag: 'd' },
      { Id: 9, Tag: 'e' },
    ];

    expect(sortTableRows(mixed, 'Id', 'asc').map((row) => row.Tag)).toEqual([
      'b',
      'e',
      'a',
      'c',
      'd',
    ]);
  });
});

describe('nextTableSort', () => {
  it('DEF-DATA-11 / BM-DATA-33: a new column starts ascending and the same column flips', () => {
    const first = nextTableSort(null, 'A');
    const second = nextTableSort(first, 'A');
    const third = nextTableSort(second, 'B');
    const back = nextTableSort(second, 'A');

    expect(first).toEqual({ column: 'A', direction: 'asc' });
    expect(second).toEqual({ column: 'A', direction: 'desc' });
    expect(third).toEqual({ column: 'B', direction: 'asc' });
    expect(back).toEqual({ column: 'A', direction: 'asc' });
  });
});
