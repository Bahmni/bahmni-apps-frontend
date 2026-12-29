import { listHeadingKey } from '@bahmni/widgets';
import en from '../../../public/locales/locale_en.json';
import es from '../../../public/locales/locale_es.json';
import type { TableRow } from '../../types/wardList';
import { getDisplayedRows } from '../roomList';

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
