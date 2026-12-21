import type { BedResponse } from '@bahmni/services';
import { toBedDetails, toFirstBedDetails } from '../bedMapper';

const bedResponse = (overrides: Record<string, unknown> = {}) =>
  ({
    bedId: 12,
    bedNumber: 'B12',
    bedType: { name: 'Double', displayName: 'Double' },
    physicalLocation: {
      uuid: 'room-uuid',
      name: 'ROOM1',
      parentLocation: { uuid: 'w', display: 'Ward A' },
    },
    patients: [],
    ...overrides,
  }) as BedResponse;

describe('toBedDetails', () => {
  it('BM-DATA-21: maps room, ward and bed type', () => {
    expect(toBedDetails(bedResponse())).toEqual({
      bedId: 12,
      bedNumber: 'B12',
      bedTypeName: 'Double',
      roomName: 'ROOM1',
      wardUuid: 'w',
      wardName: 'Ward A',
      physicalLocationUuid: 'room-uuid',
      patients: [],
    });
  });

  it('DEF-DATA-26 / BM-DATA-22 / BM-DATA-61: a null bed type and a null physical location do not throw', () => {
    expect(
      toBedDetails(bedResponse({ bedType: null, physicalLocation: null })),
    ).toMatchObject({
      bedTypeName: null,
      roomName: null,
      wardUuid: null,
      wardName: null,
      physicalLocationUuid: null,
    });
  });

  it('DEF-DATA-24 / BM-DATA-54: a bed mapped on a ward keeps the ward as its physical location', () => {
    expect(
      toBedDetails(
        bedResponse({
          physicalLocation: {
            uuid: 'E',
            name: 'Emergency Ward',
            parentLocation: { uuid: 'H', display: 'Hospital' },
          },
        }),
      ),
    ).toMatchObject({
      roomName: 'Emergency Ward',
      wardUuid: 'H',
      wardName: 'Hospital',
      physicalLocationUuid: 'E',
    });
  });

  it.each([
    ['no identifiers key', {}],
    ['an empty identifiers list', { identifiers: [] }],
    ['an identifier entry without a value', { identifiers: [{ uuid: 'i1' }] }],
  ])(
    'DEF-ADMIT-19, BM-ADMIT-27, DEF-DATA-14 / BM-DATA-47: a patient with %s has its identifier read from the display and the mapper never throws',
    (_label, identifiers) => {
      const bed = toBedDetails(
        bedResponse({
          patients: [
            { uuid: 'p1', display: 'IQ201 - Jane Doe', ...identifiers },
          ],
        }),
      );

      expect(bed.patients[0]).toMatchObject({
        uuid: 'p1',
        identifier: 'IQ201',
        name: 'Jane Doe',
      });
    },
  );
  });

  it('BM-DATA-53: the identifier field wins over the display', () => {
    const bed = toBedDetails(
      bedResponse({
        patients: [
          {
            uuid: 'p1',
            display: 'OLD - Jane Doe',
            identifiers: [{ identifier: 'IQ201' }],
            person: { gender: 'F', age: 30 },
          },
        ],
      }),
    );

    expect(bed.patients[0]).toEqual({
      uuid: 'p1',
      identifier: 'IQ201',
      name: 'Jane Doe',
      gender: 'F',
      age: 30,
    });
  });

  it('FR-DATA-010: a display without a separator is the name only, a patient without a display has no name, and absent patients are an empty list', () => {
    const bed = toBedDetails(
      bedResponse({
        patients: [{ uuid: 'p1', display: 'Jane Doe' }, { uuid: 'p2' }],
      }),
    );

    expect(bed.patients).toEqual([
      {
        uuid: 'p1',
        identifier: null,
        name: 'Jane Doe',
        gender: null,
        age: null,
      },
      { uuid: 'p2', identifier: null, name: null, gender: null, age: null },
    ]);
    expect(
      toBedDetails(
        bedResponse({ patients: undefined, bedType: { name: 'Single' } }),
      ),
    ).toMatchObject({ patients: [], bedTypeName: 'Single' });
  });
});

describe('toFirstBedDetails', () => {
  it('BM-DATA-25 / BM-DATA-26: maps the first bed, or null when there is none', () => {
    expect(toFirstBedDetails([bedResponse()])).toMatchObject({ bedId: 12 });
    expect(toFirstBedDetails([])).toBeNull();
  });
});
