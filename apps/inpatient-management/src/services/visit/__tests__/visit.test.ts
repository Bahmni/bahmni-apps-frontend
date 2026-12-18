import { get } from '@bahmni/services';
import { getActiveVisits, getVisitSummary } from '../visit';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  get: jest.fn(),
}));

const mockGet = get as jest.Mock;

beforeEach(() => mockGet.mockReset());

describe('getActiveVisits', () => {
  it('FR-DATA-019: asks for the open visits with the custom representation and maps location and dates', async () => {
    mockGet.mockResolvedValueOnce({
      results: [
        {
          uuid: 'v1',
          startDatetime: '2026-01-01T10:00:00.000+0000',
          stopDatetime: null,
          visitType: { name: 'IPD' },
          location: { uuid: 'L1' },
        },
      ],
    });

    const visits = await getActiveVisits('p1');

    expect(mockGet).toHaveBeenCalledWith('/openmrs/ws/rest/v1/visit', {
      params: {
        patient: 'p1',
        includeInactive: false,
        v: 'custom:(uuid,startDatetime,stopDatetime,visitType,location:(uuid))',
      },
    });
    expect(visits).toEqual([
      {
        uuid: 'v1',
        visitTypeName: 'IPD',
        startDatetime: '2026-01-01T10:00:00.000+0000',
        stopDatetime: null,
        locationUuid: 'L1',
      },
    ]);
  });
});

describe('getVisitSummary', () => {
  it('BM-DATA-36: an empty body with HTTP 200 resolves null', async () => {
    mockGet.mockResolvedValueOnce('');

    await expect(getVisitSummary('v1')).resolves.toBeNull();
    expect(mockGet).toHaveBeenCalledWith(
      '/openmrs/ws/rest/v1/bahmnicore/visit/summary',
      {
        params: { visitUuid: 'v1' },
      },
    );
  });

  it('DEF-DATA-07 / FR-DATA-022: maps the real property names and has no completion date', async () => {
    mockGet.mockResolvedValueOnce({
      uuid: 'v1',
      visitType: 'IPD',
      startDateTime: 1700000000000,
      stopDateTime: null,
      admissionDetails: {
        uuid: 'a',
        date: 1700000000000,
        provider: 'Dr X',
        notes: 'n',
      },
      dischargeDetails: null,
    });

    const summary = await getVisitSummary('v1');

    expect(summary).toEqual({
      uuid: 'v1',
      visitType: 'IPD',
      startDateTime: 1700000000000,
      stopDateTime: null,
      admissionDetails: {
        uuid: 'a',
        date: 1700000000000,
        provider: 'Dr X',
        notes: 'n',
      },
      dischargeDetails: null,
    });
  });
});

describe('response tolerance (B-03)', () => {
  it('FR-DATA-019 / FR-DATA-022: visits and summaries with missing fields get null defaults', async () => {
    mockGet.mockResolvedValueOnce({
      results: [
        { uuid: 'v1', visitType: { display: 'Inpatient' } },
        { uuid: 'v2' },
      ],
    });
    await expect(getActiveVisits('p1')).resolves.toEqual([
      {
        uuid: 'v1',
        visitTypeName: 'Inpatient',
        startDatetime: null,
        stopDatetime: null,
        locationUuid: null,
      },
      {
        uuid: 'v2',
        visitTypeName: null,
        startDatetime: null,
        stopDatetime: null,
        locationUuid: null,
      },
    ]);
    mockGet.mockResolvedValueOnce({});
    await expect(getActiveVisits('p1')).resolves.toEqual([]);

    mockGet.mockResolvedValueOnce({ admissionDetails: {} });
    await expect(getVisitSummary('v9')).resolves.toEqual({
      uuid: 'v9',
      visitType: '',
      startDateTime: null,
      stopDateTime: null,
      admissionDetails: { uuid: '', date: null, provider: null, notes: null },
      dischargeDetails: null,
    });
  });
});
