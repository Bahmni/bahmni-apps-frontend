import { assignBed, getBedById, getBedsByPatient } from '../bedService';

const mockGet = jest.fn();
const mockPost = jest.fn();

jest.mock('../../api', () => ({
  get: (...args: unknown[]) => mockGet(...args),
  post: (...args: unknown[]) => mockPost(...args),
}));

const bed = { bedId: 12, bedNumber: 'B12' };

describe('bedService', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  describe('getBedById', () => {
    it('requests the numeric bed id and returns the response as sent', async () => {
      mockGet.mockResolvedValueOnce(bed);

      await expect(getBedById(12)).resolves.toBe(bed);
      expect(mockGet).toHaveBeenCalledWith('/openmrs/ws/rest/v1/beds/12');
    });
  });

  describe('getBedsByPatient', () => {
    it('sends the patient with the full representation and returns the beds', async () => {
      mockGet.mockResolvedValueOnce({ results: [bed] });

      await expect(getBedsByPatient('p1')).resolves.toEqual([bed]);
      expect(mockGet).toHaveBeenCalledWith('/openmrs/ws/rest/v1/beds', {
        params: { patientUuid: 'p1', v: 'full' },
      });
    });

    it('adds the visit and the visit search when a visit is given', async () => {
      mockGet.mockResolvedValueOnce({ results: [bed] });

      await getBedsByPatient('p1', 'v1');

      expect(mockGet).toHaveBeenCalledWith('/openmrs/ws/rest/v1/beds', {
        params: {
          patientUuid: 'p1',
          v: 'full',
          visitUuid: 'v1',
          s: 'bedDetailsFromVisit',
        },
      });
    });

    it('resolves an empty list when the response has no results', async () => {
      mockGet.mockResolvedValueOnce({});

      await expect(getBedsByPatient('p1')).resolves.toEqual([]);
    });
  });

  describe('assignBed', () => {
    it('posts exactly the patient and the encounter to the numeric bed id', async () => {
      mockPost.mockResolvedValueOnce(bed);

      await expect(
        assignBed({ bedId: 12, patientUuid: 'p1', encounterUuid: 'e1' }),
      ).resolves.toBe(bed);
      expect(mockPost).toHaveBeenCalledWith('/openmrs/ws/rest/v1/beds/12', {
        patientUuid: 'p1',
        encounterUuid: 'e1',
      });
    });

    it('rejects before any request when the encounter uuid is empty', async () => {
      await expect(
        assignBed({ bedId: 12, patientUuid: 'p1', encounterUuid: '' }),
      ).rejects.toThrow('encounter uuid');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });
});
