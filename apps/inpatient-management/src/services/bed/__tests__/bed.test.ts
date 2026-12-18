import { get, post } from '@bahmni/services';
import { assignBedToPatient, getBedByPatient, getBedDetails } from '../bed';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  get: jest.fn(),
  post: jest.fn(),
}));

const mockGet = get as jest.Mock;
const mockPost = post as jest.Mock;

const rawBed = (overrides: Record<string, unknown> = {}) => ({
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
});

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
});

describe('getBedDetails', () => {
  it('BM-DATA-21: requests the numeric id and maps room, ward and bed type', async () => {
    mockGet.mockResolvedValueOnce(rawBed());

    await expect(getBedDetails(12)).resolves.toEqual({
      bedId: 12,
      bedNumber: 'B12',
      bedTypeName: 'Double',
      roomName: 'ROOM1',
      wardUuid: 'w',
      wardName: 'Ward A',
      physicalLocationUuid: 'room-uuid',
      patients: [],
    });
    expect(mockGet).toHaveBeenCalledWith('/openmrs/ws/rest/v1/beds/12');
  });

  it('DEF-DATA-26 / BM-DATA-22 / BM-DATA-61: a null bed type and a null physical location do not throw', async () => {
    mockGet.mockResolvedValueOnce(
      rawBed({ bedType: null, physicalLocation: null }),
    );

    await expect(getBedDetails(12)).resolves.toMatchObject({
      bedTypeName: null,
      roomName: null,
      wardUuid: null,
      wardName: null,
      physicalLocationUuid: null,
    });
  });

  it('DEF-DATA-24 / BM-DATA-54: a bed mapped on a ward keeps the ward as its physical location', async () => {
    mockGet.mockResolvedValueOnce(
      rawBed({
        physicalLocation: {
          uuid: 'E',
          name: 'Emergency Ward',
          parentLocation: { uuid: 'H', display: 'Hospital' },
        },
      }),
    );

    await expect(getBedDetails(12)).resolves.toMatchObject({
      roomName: 'Emergency Ward',
      wardUuid: 'H',
      wardName: 'Hospital',
      physicalLocationUuid: 'E',
    });
  });

  it('DEF-DATA-14 / BM-DATA-47: a default-representation bed with no patients has none, and its patient is read from the display', async () => {
    mockGet.mockResolvedValueOnce(
      rawBed({
        patients: [
          {
            uuid: 'p1',
            display: 'IQ201 - Jane Doe',
            identifiers: [{ uuid: 'i1' }],
          },
        ],
      }),
    );
    const bed = await getBedDetails(12);

    expect(bed.patients[0]).toMatchObject({
      uuid: 'p1',
      identifier: 'IQ201',
      name: 'Jane Doe',
    });
  });

  it('BM-DATA-53: the identifier field wins over the display', async () => {
    const raw = rawBed({
      patients: [
        {
          uuid: 'p1',
          display: 'OLD - Jane Doe',
          identifiers: [{ identifier: 'IQ201' }],
          person: { gender: 'F', age: 30 },
        },
      ],
    });
    mockGet.mockResolvedValueOnce(raw);

    const bed = await getBedDetails(12);

    expect(bed.patients[0]).toEqual({
      uuid: 'p1',
      identifier: 'IQ201',
      name: 'Jane Doe',
      gender: 'F',
      age: 30,
    });
  });
});

describe('getBedByPatient', () => {
  it('BM-DATA-25 / BM-DATA-26: sends the patient (and the visit search when given) and resolves null when there is no bed', async () => {
    mockGet.mockResolvedValueOnce({ results: [rawBed()] });
    await expect(getBedByPatient('p1')).resolves.toMatchObject({ bedId: 12 });
    expect(mockGet).toHaveBeenLastCalledWith('/openmrs/ws/rest/v1/beds', {
      params: { patientUuid: 'p1', v: 'full' },
    });

    mockGet.mockResolvedValueOnce({ results: [] });
    await expect(getBedByPatient('p1', 'v1')).resolves.toBeNull();
    expect(mockGet).toHaveBeenLastCalledWith('/openmrs/ws/rest/v1/beds', {
      params: {
        patientUuid: 'p1',
        v: 'full',
        visitUuid: 'v1',
        s: 'bedDetailsFromVisit',
      },
    });
  });
});

describe('assignBedToPatient', () => {
  it('BM-DATA-27: posts exactly the patient and encounter to the numeric bed id', async () => {
    mockPost.mockResolvedValueOnce(rawBed());

    await assignBedToPatient({
      bedId: 12,
      patientUuid: 'p1',
      encounterUuid: 'e1',
    });

    expect(mockPost).toHaveBeenCalledWith('/openmrs/ws/rest/v1/beds/12', {
      patientUuid: 'p1',
      encounterUuid: 'e1',
    });
  });

  it('DEF-DATA-15 / BM-DATA-67: without an encounter uuid it rejects before any request', async () => {
    await expect(
      assignBedToPatient({ bedId: 12, patientUuid: 'p1', encounterUuid: '' }),
    ).rejects.toThrow();
    expect(mockPost).not.toHaveBeenCalled();
  });
});

describe('response tolerance (B-03)', () => {
  it('FR-DATA-010: a patient display without a separator is the name only, a patient without a display has no name, and absent patients are an empty list', async () => {
    mockGet.mockResolvedValueOnce(
      rawBed({
        patients: [{ uuid: 'p1', display: 'Jane Doe' }, { uuid: 'p2' }],
      }),
    );
    const bed = await getBedDetails(12);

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

    mockGet.mockResolvedValueOnce(
      rawBed({ patients: undefined, bedType: { name: 'Single' } }),
    );
    await expect(getBedDetails(12)).resolves.toMatchObject({
      patients: [],
      bedTypeName: 'Single',
    });
  });
});
