import type { BedLayoutResponse } from '@bahmni/services';
import {
  toAdmissionLocationLayout,
  toAdmissionLocationSummaries,
} from '../wardMapper';

const layoutOf = (bedLayouts: BedLayoutResponse[]) =>
  toAdmissionLocationLayout(
    {
      ward: { uuid: 'w1', name: 'ICU' },
      totalBeds: 5,
      occupiedBeds: 2,
      bedLayouts,
    } as never,
    'w1',
  );

describe('toAdmissionLocationSummaries', () => {
  it('BM-DATA-13: maps each ward to its summary', () => {
    expect(
      toAdmissionLocationSummaries([
        { ward: { uuid: 'w1', name: 'ICU' }, totalBeds: 5, occupiedBeds: 2 },
      ]),
    ).toEqual([{ uuid: 'w1', name: 'ICU', totalBeds: 5, occupiedBeds: 2 }]);
  });

  it('FR-DATA-001: entries without a ward are skipped, a missing name falls back to the display and missing counts are 0', () => {
    expect(
      toAdmissionLocationSummaries([
        { ward: { uuid: 'w1', display: 'ICU' } },
        { totalBeds: 3 },
        { ward: { uuid: 'w2' } },
      ]),
    ).toEqual([
      { uuid: 'w1', name: 'ICU', totalBeds: 0, occupiedBeds: 0 },
      { uuid: 'w2', name: '', totalBeds: 0, occupiedBeds: 0 },
    ]);
  });
});

describe('toAdmissionLocationLayout', () => {
  it('BM-DATA-12 / BM-DATA-14: takes the name and the totals from the detail response itself', () => {
    expect(layoutOf([])).toEqual({
      uuid: 'w1',
      name: 'ICU',
      totalBeds: 5,
      occupiedBeds: 2,
      bedLayouts: [],
    });
  });

  it('FR-DATA-002: a missing ward and layout fall back to the requested uuid, an empty name, 0 counts and an empty layout', () => {
    expect(toAdmissionLocationLayout({}, 'w9')).toEqual({
      uuid: 'w9',
      name: '',
      totalBeds: 0,
      occupiedBeds: 0,
      bedLayouts: [],
    });
  });

  it('FR-DATA-002: a missing ward name falls back to the display', () => {
    expect(
      toAdmissionLocationLayout({ ward: { uuid: 'w1', display: 'ICU' } }, 'w1')
        .name,
    ).toBe('ICU');
  });

  it('DEF-DATA-16 / BM-DATA-05 / BM-DATA-06 / BM-DATA-68: a null bed type, null tag maps and a bed type without id are tolerated', () => {
    const { bedLayouts } = layoutOf([
      {
        rowNumber: 1,
        columnNumber: 1,
        bedId: 1,
        bedUuid: 'b1',
        bedNumber: 'B1',
        status: 'AVAILABLE',
        location: 'R1',
        bedType: null,
        bedTagMaps: null,
      },
      {
        rowNumber: 1,
        columnNumber: 2,
        bedId: 2,
        status: 'AVAILABLE',
        location: 'R1',
        bedType: { displayName: 'Double Bed' },
      },
    ]);

    expect(bedLayouts[0]).toMatchObject({
      bedTypeName: null,
      bedTagMaps: [],
      roomName: 'R1',
    });
    expect(bedLayouts[1].bedTypeName).toBe('Double Bed');
  });

  it('BM-DATA-07 / BM-DATA-52: the first patient is the bed patient with an occupant count, named from the preferred name', () => {
    const patient = (uuid: string, identifier: string) => ({
      uuid,
      person: {
        gender: 'F',
        age: 30,
        preferredName: { givenName: 'Jane', familyName: 'Doe' },
      },
      identifiers: [{ identifier }],
    });

    const { bedLayouts } = layoutOf([
      {
        bedId: 1,
        status: 'OCCUPIED',
        location: 'R1',
        patients: [patient('p1', 'IQ201'), patient('p2', 'IQ202')],
      },
      { bedId: 2, status: 'AVAILABLE', location: 'R1', patients: [] },
      { bedId: 3, status: 'AVAILABLE', location: 'R1' },
    ]);

    expect(bedLayouts[0].patient).toEqual({
      uuid: 'p1',
      identifier: 'IQ201',
      name: 'Jane Doe',
      gender: 'F',
      age: 30,
    });
    expect(bedLayouts[0].occupantCount).toBe(2);
    expect(bedLayouts[1]).toMatchObject({ patient: null, occupantCount: 0 });
    expect(bedLayouts[2]).toMatchObject({ patient: null, occupantCount: 0 });
  });

  it('FR-DATA-003: an empty layout cell has no bed, no uuid, no number and no status', () => {
    const { bedLayouts } = layoutOf([
      {
        rowNumber: 2,
        columnNumber: 3,
        bedId: null,
        status: null,
        location: 'R1',
      },
    ]);

    expect(bedLayouts[0]).toMatchObject({
      rowNumber: 2,
      columnNumber: 3,
      bedId: null,
      bedUuid: null,
      bedNumber: null,
      status: null,
    });
  });

  it('FR-DATA-003: a bed without a room, position or patient details gets the defaults and a patient without a person has no name, gender, age or identifier', () => {
    const { bedLayouts } = layoutOf([
      { bedId: 1, status: 'OCCUPIED', patients: [{ uuid: 'p1' }] },
    ]);

    expect(bedLayouts[0]).toMatchObject({
      roomName: '',
      rowNumber: 1,
      columnNumber: 1,
    });
    expect(bedLayouts[0].patient).toEqual({
      uuid: 'p1',
      identifier: null,
      name: null,
      gender: null,
      age: null,
    });
  });
});
