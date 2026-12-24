import type { BedPrintContext } from '@bahmni/widgets';
import {
  buildWardListPrintData,
  buildWardListRenderContext,
  isEmptyRow,
} from '../wardListPrint';

const context = (rows: BedPrintContext['rows'], headings: string[]) =>
  ({
    room: {
      name: 'Room-1',
      totalBeds: 5,
      availableBeds: 3,
      occupiedBeds: 2,
      beds: [],
    },
    wardName: 'General Ward',
    headings,
    rows,
  }) as BedPrintContext;

const SIX = [
  'Bed Number',
  'Bed Tags',
  'Bed Status',
  'Patient ID',
  'Patient Name',
  'Age',
];

describe('ward-list print data', () => {
  it('BM-PRINT-09: without configured attributes the headings are the ones the list shows, in that order', () => {
    const row = {
      'Bed Number': 'G1',
      'Bed Tags': '',
      'Bed Status': 'AVAILABLE',
      'Patient ID': '',
      'Patient Name': '',
      Age: '',
    };

    const data = buildWardListPrintData(context([row], SIX), []);

    expect(data.headings).toEqual(SIX);
    expect(data.rows).toEqual([row]);
  });

  it('BM-PRINT-10: configured attributes win, in their order, and a heading missing from the rows is a blank column', () => {
    const data = buildWardListPrintData(
      context([{ 'Bed Number': 'G1', 'Patient Name': 'Alice' }], SIX),
      ['Bed Number', 'Patient Name', 'Missing'],
    );

    expect(data.headings).toEqual(['Bed Number', 'Patient Name', 'Missing']);
    expect(data.rows).toEqual([
      { 'Bed Number': 'G1', 'Patient Name': 'Alice' },
    ]);
  });

  it('DEF-PRINT-06, BM-PRINT-11: an all-empty row is dropped, while a row whose only content is 0 is kept', () => {
    const empty = { 'Bed Number': '', 'Patient Name': '   ', Age: null };
    const infant = { 'Bed Number': 'G2', 'Patient Name': '', Age: 0 };

    const data = buildWardListPrintData(
      context([empty, infant], ['Bed Number', 'Patient Name', 'Age']),
      undefined,
    );

    expect(data.rows).toEqual([infant]);
  });

  it('DEF-PRINT-02, BM-PRINT-13, FR-PRINT-004, FR-PRINT-008: the render context keeps the ward and room names separate and carries the occupancy; an absent handler is empty', () => {
    expect(
      buildWardListRenderContext(context([], SIX), undefined, undefined),
    ).toEqual({
      wardName: 'General Ward',
      roomName: 'Room-1',
      handler: '',
      columns: '',
      totalBeds: '5',
      occupiedBeds: '2',
    });
  });

  it('R-53, DEF-PRINT-06: a heading named after an inherited member is never read, so the row counts as empty', () => {
    expect(isEmptyRow({}, ['__proto__'])).toBe(true);
    expect(isEmptyRow({ constructor: '' }, ['constructor'])).toBe(true);
    expect(isEmptyRow({ toString: 'G1' }, ['toString'])).toBe(false);
  });
});
