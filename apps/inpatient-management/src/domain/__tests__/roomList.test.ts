import en from '../../../public/locales/locale_en.json';
import es from '../../../public/locales/locale_es.json';
import type { TableRow } from '../../services/wardList/models';
import { getDisplayedRows, listHeadingKey, toListRows } from '../roomList';

describe('listHeadingKey', () => {
  it.each([
    ['Bed', 'INPATIENT_LIST_HEADING_BED'],
    ['Admission By', 'INPATIENT_LIST_HEADING_ADMISSION_BY'],
    ['ADT Notes', 'INPATIENT_LIST_HEADING_ADT_NOTES'],
    ['Custom Col', 'INPATIENT_LIST_HEADING_CUSTOM_COL'],
    ['Diagnosis  --  Datetime', 'INPATIENT_LIST_HEADING_DIAGNOSIS_DATETIME'],
    ['(Bed) Number!', 'INPATIENT_LIST_HEADING_BED_NUMBER'],
  ])('BM-BED-30: %s -> %s', (alias, key) => {
    expect(listHeadingKey(alias)).toBe(key);
  });
});

const SHIPPED_ALIASES = [
  'Bed',
  'Name',
  'Id',
  'Gender',
  'Age',
  'Admission By',
  'Admission Time',
  'ADT Notes',
  'Disposition By',
  'Disposition Time',
  'Diagnosis',
  'Diagnosis Certainty',
  'Diagnosis Order',
  'Diagnosis Status',
  'Diagnosis Provider',
  'Diagnosis Datetime',
  'Bed Number',
  'Bed Tags',
  'Bed Status',
  'Patient ID',
  'Patient Name',
];

describe('shipped list headings', () => {
  it.each(SHIPPED_ALIASES)(
    'FR-BED-038, BM-BED-30: the heading key of "%s" exists in en and es',
    (alias) => {
      const key = listHeadingKey(alias);
      expect(Object.keys(en)).toContain(key);
      expect((es as Record<string, string>)[key]).toBeTruthy();
    },
  );
});

describe('toListRows', () => {
  const rows: TableRow[] = [
    { Bed: 'G1', Name: 'Jane', id: 'sql-id' },
    { Bed: 'G2', Name: null, id: 5 },
  ];

  it('BM-BED-30: gives each row a synthetic id and col: keys, so a column named id cannot collide, and shows null as empty', () => {
    expect(toListRows(rows, ['Bed', 'Name', 'id'])).toEqual([
      { id: 'row-0', 'col:Bed': 'G1', 'col:Name': 'Jane', 'col:id': 'sql-id' },
      { id: 'row-1', 'col:Bed': 'G2', 'col:Name': '', 'col:id': 5 },
    ]);
  });
});

describe('getDisplayedRows', () => {
  const rows: TableRow[] = [{ Id: '3' }, { Id: '' }, { Id: '1' }, { Id: '2' }];
  const ids = (shown: TableRow[]) => shown.map((row) => row.Id);

  it('BM-BED-62: no sort keeps the server order; ASC and DESC sort with empty values last and do not mutate the input', () => {
    expect(ids(getDisplayedRows(rows, null))).toEqual(['3', '', '1', '2']);
    expect(
      ids(getDisplayedRows(rows, { key: 'Id', direction: 'ASC' })),
    ).toEqual(['1', '2', '3', '']);
    expect(
      ids(getDisplayedRows(rows, { key: 'Id', direction: 'DESC' })),
    ).toEqual(['3', '2', '1', '']);
    expect(ids(rows)).toEqual(['3', '', '1', '2']);
  });
});
