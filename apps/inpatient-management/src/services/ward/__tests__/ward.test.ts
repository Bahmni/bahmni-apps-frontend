import { get } from '@bahmni/services';
import { getAdmissionLocationDetail, getAdmissionLocations } from '../ward';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  get: jest.fn(),
}));

const mockGet = get as jest.Mock;

const wardEntry = (
  uuid: string,
  name: string,
  totalBeds = 5,
  occupiedBeds = 2,
) => ({
  ward: { uuid, name },
  totalBeds,
  occupiedBeds,
});

beforeEach(() => mockGet.mockReset());

describe('getAdmissionLocations', () => {
  it('BM-DATA-13: maps each ward to its summary and an absent results list to an empty list', async () => {
    mockGet.mockResolvedValueOnce({ results: [wardEntry('w1', 'ICU')] });

    await expect(getAdmissionLocations()).resolves.toEqual([
      { uuid: 'w1', name: 'ICU', totalBeds: 5, occupiedBeds: 2 },
    ]);
    expect(mockGet).toHaveBeenCalledWith(
      '/openmrs/ws/rest/v1/admissionLocation/',
      {
        params: { limit: 200 },
      },
    );

    mockGet.mockResolvedValueOnce({});
    await expect(getAdmissionLocations()).resolves.toEqual([]);
  });

  it('BM-DATA-60: follows the next links until the list is complete, as a same-origin path', async () => {
    mockGet
      .mockResolvedValueOnce({
        results: [wardEntry('w1', 'A')],
        links: [
          {
            rel: 'next',
            uri: 'http://bahmni.test/openmrs/ws/rest/v1/admissionLocation/?limit=100&startIndex=100',
          },
        ],
      })
      .mockResolvedValueOnce({ results: [wardEntry('w2', 'B')] });

    const wards = await getAdmissionLocations();

    expect(wards.map((ward) => ward.uuid)).toEqual(['w1', 'w2']);
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(mockGet).toHaveBeenLastCalledWith(
      '/openmrs/ws/rest/v1/admissionLocation/?limit=100&startIndex=100',
    );
  });
});

describe('getAdmissionLocationDetail', () => {
  const detail = (bedLayouts: unknown[]) => ({
    ward: { uuid: 'w1', name: 'ICU' },
    totalBeds: 5,
    occupiedBeds: 2,
    bedLayouts,
  });

  it('DEF-DATA-02 / BM-DATA-12 / BM-DATA-14: requests the full detail and takes the totals from the detail response itself', async () => {
    mockGet.mockResolvedValueOnce(detail([]));

    const result = await getAdmissionLocationDetail('w1');

    expect(mockGet).toHaveBeenCalledWith(
      '/openmrs/ws/rest/v1/admissionLocation/w1',
      {
        params: { v: 'full' },
      },
    );
    expect(result).toEqual({
      uuid: 'w1',
      name: 'ICU',
      totalBeds: 5,
      occupiedBeds: 2,
      bedLayouts: [],
    });
  });

  it('DEF-DATA-16 / BM-DATA-05 / BM-DATA-06 / BM-DATA-68: a null bed type, null tag maps and a bed type without id are tolerated', async () => {
    mockGet.mockResolvedValueOnce(
      detail([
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
          bedUuid: 'b2',
          bedNumber: 'B2',
          status: 'AVAILABLE',
          location: 'R1',
          bedType: {
            uuid: 't',
            name: 'Double',
            displayName: 'Double Bed',
            description: 'd',
          },
        },
      ]),
    );

    const { bedLayouts } = await getAdmissionLocationDetail('w1');

    expect(bedLayouts[0]).toMatchObject({
      bedTypeName: null,
      bedTagMaps: [],
      roomName: 'R1',
    });
    expect(bedLayouts[1].bedTypeName).toBe('Double Bed');
  });

  it('BM-DATA-07 / BM-DATA-52: the first patient is the bed patient with an occupant count, and the name and identifier come from the custom representation', async () => {
    const patient = (uuid: string, identifier: string) => ({
      uuid,
      person: {
        gender: 'F',
        age: 30,
        preferredName: { givenName: 'Jane', familyName: 'Doe' },
      },
      identifiers: [{ identifier }],
    });
    mockGet.mockResolvedValueOnce(
      detail([
        {
          rowNumber: 1,
          columnNumber: 1,
          bedId: 1,
          status: 'OCCUPIED',
          location: 'R1',
          patients: [patient('p1', 'IQ201'), patient('p2', 'IQ202')],
        },
        {
          rowNumber: 1,
          columnNumber: 2,
          bedId: 2,
          status: 'AVAILABLE',
          location: 'R1',
          patients: [],
        },
        {
          rowNumber: 1,
          columnNumber: 3,
          bedId: 3,
          status: 'AVAILABLE',
          location: 'R1',
        },
      ]),
    );

    const { bedLayouts } = await getAdmissionLocationDetail('w1');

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

  it('FR-DATA-003: an empty layout cell has no bed, no uuid, no number and no status', async () => {
    mockGet.mockResolvedValueOnce(
      detail([
        {
          rowNumber: 2,
          columnNumber: 3,
          bedId: null,
          status: null,
          location: 'R1',
        },
      ]),
    );

    const { bedLayouts } = await getAdmissionLocationDetail('w1');

    expect(bedLayouts[0]).toMatchObject({
      rowNumber: 2,
      columnNumber: 3,
      bedId: null,
      bedUuid: null,
      bedNumber: null,
      status: null,
    });
  });
});

describe('ward uuid in the URL', () => {
  it('FR-DATA-002: a reserved character of the route uuid is escaped (R-38), never added to the path', async () => {
    mockGet.mockResolvedValueOnce({});

    await getAdmissionLocationDetail('a/b?c');

    expect(mockGet.mock.calls[0][0]).toBe(
      '/openmrs/ws/rest/v1/admissionLocation/a%2Fb%3Fc',
    );
  });
});

describe('response tolerance (B-03)', () => {
  it('FR-DATA-001 / FR-DATA-002: entries without a ward are skipped, a missing name falls back to the display, missing counts are 0 and a missing layout is empty', async () => {
    mockGet.mockResolvedValueOnce({
      results: [
        { ward: { uuid: 'w1', display: 'ICU' } },
        { totalBeds: 3 },
        { ward: { uuid: 'w2' } },
      ],
    });

    await expect(getAdmissionLocations()).resolves.toEqual([
      { uuid: 'w1', name: 'ICU', totalBeds: 0, occupiedBeds: 0 },
      { uuid: 'w2', name: '', totalBeds: 0, occupiedBeds: 0 },
    ]);

    mockGet.mockResolvedValueOnce({});
    await expect(getAdmissionLocationDetail('w9')).resolves.toEqual({
      uuid: 'w9',
      name: '',
      totalBeds: 0,
      occupiedBeds: 0,
      bedLayouts: [],
    });
  });

  it('FR-DATA-003: a patient without a person or identifiers has no name, gender, age or identifier', async () => {
    mockGet.mockResolvedValueOnce({
      ward: { uuid: 'w1', display: 'ICU' },
      bedLayouts: [
        { bedId: 1, status: 'OCCUPIED', patients: [{ uuid: 'p1' }] },
      ],
    });

    const { name, bedLayouts } = await getAdmissionLocationDetail('w1');

    expect(name).toBe('ICU');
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
