import type { BedListRow } from '../../bedLayout/models';
import {
  headingOfColumnKey,
  listColumnKey,
  listHeadingKey,
  toListRows,
} from '../utils';

describe('listHeadingKey', () => {
  it.each([
    ['Bed', 'INPATIENT_LIST_HEADING_BED'],
    ['Admission By', 'INPATIENT_LIST_HEADING_ADMISSION_BY'],
    ['ADT Notes', 'INPATIENT_LIST_HEADING_ADT_NOTES'],
    ['Custom Col', 'INPATIENT_LIST_HEADING_CUSTOM_COL'],
    ['Diagnosis  --  Datetime', 'INPATIENT_LIST_HEADING_DIAGNOSIS_DATETIME'],
    ['(Bed) Number!', 'INPATIENT_LIST_HEADING_BED_NUMBER'],
  ])('%s -> %s', (alias, key) => {
    expect(listHeadingKey(alias)).toBe(key);
  });
});

describe('column keys', () => {
  it('the header key of a heading round-trips to the raw heading', () => {
    expect(listColumnKey('Admission By')).toBe('col:Admission By');
    expect(headingOfColumnKey(listColumnKey('Admission By'))).toBe(
      'Admission By',
    );
  });
});

describe('toListRows', () => {
  const rows: BedListRow[] = [
    { Bed: 'G1', Name: 'Jane', id: 'sql-id' },
    { Bed: 'G2', Name: null, id: 5 },
  ];

  it('gives each row a synthetic id and col: keys, so a column named id cannot collide, and shows null as empty', () => {
    expect(toListRows(rows, ['Bed', 'Name', 'id'])).toEqual([
      { id: 'row-0', 'col:Bed': 'G1', 'col:Name': 'Jane', 'col:id': 'sql-id' },
      { id: 'row-1', 'col:Bed': 'G2', 'col:Name': '', 'col:id': 5 },
    ]);
  });
});
