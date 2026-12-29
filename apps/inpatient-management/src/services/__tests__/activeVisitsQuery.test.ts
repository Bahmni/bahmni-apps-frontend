import { getOpenVisitsByPatient } from '@bahmni/services';
import { inpatientKeys } from '../../constants/queryKeys';
import { toActiveVisit } from '../../domain/mappers/visitMapper';
import {
  activeVisitsQueryOptions,
  fetchActiveVisits,
} from '../activeVisitsQuery';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getOpenVisitsByPatient: jest.fn(),
}));

const mockGetVisits = getOpenVisitsByPatient as jest.Mock;
const VISITS = [
  {
    uuid: 'v1',
    visitType: { name: 'IPD' },
    startDatetime: '2026-12-01T10:00:00.000+0000',
    stopDatetime: null,
    location: { uuid: 'L1' },
  },
  {
    uuid: 'v2',
    visitType: { name: 'OPD' },
    startDatetime: null,
    stopDatetime: null,
    location: null,
  },
];

describe('activeVisitsQuery', () => {
  it('fetchActiveVisits: normalises every open visit with the shared mapper, in server order', async () => {
    mockGetVisits.mockResolvedValue(VISITS);

    const visits = await fetchActiveVisits('P1');

    expect(mockGetVisits).toHaveBeenCalledWith('P1');
    expect(visits).toEqual(VISITS.map(toActiveVisit));
    expect(visits.map((visit) => visit.uuid)).toEqual(['v1', 'v2']);
  });

  it('AD-04: the query options are the one registry key of the patient, always fresh (staleTime 0)', () => {
    const options = activeVisitsQueryOptions('P1');

    expect(options.queryKey).toEqual(inpatientKeys.visits('P1'));
    expect(options.staleTime).toBe(0);
  });

  it('AD-04: the query function of the options fetches that patient', async () => {
    mockGetVisits.mockResolvedValue([]);

    await expect(activeVisitsQueryOptions('P7').queryFn()).resolves.toEqual([]);

    expect(mockGetVisits).toHaveBeenLastCalledWith('P7');
  });

  it('a request that fails rejects, so the caller can classify the error', async () => {
    mockGetVisits.mockRejectedValue(new Error('boom'));

    await expect(fetchActiveVisits('P1')).rejects.toThrow('boom');
  });
});
