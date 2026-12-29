import {
  getAdmissionLocationDetail,
  getAdmissionLocations,
} from '../admissionLocationService';

const mockGet = jest.fn();

jest.mock('../../api', () => ({
  get: (...args: unknown[]) => mockGet(...args),
}));

describe('admissionLocationService', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  describe('getAdmissionLocations', () => {
    it('requests the list URL with its trailing slash and an explicit limit and returns the entries as sent', async () => {
      const entry = { ward: { uuid: 'w1', name: 'ICU' }, totalBeds: 5 };
      mockGet.mockResolvedValueOnce({ results: [entry] });

      await expect(getAdmissionLocations()).resolves.toEqual([entry]);
      expect(mockGet).toHaveBeenCalledWith(
        '/openmrs/ws/rest/v1/admissionLocation/',
        { params: { limit: 200 } },
      );
    });

    it('follows the next links until the list is complete, as a same-origin path', async () => {
      mockGet
        .mockResolvedValueOnce({
          results: [{ ward: { uuid: 'w1' } }],
          links: [
            {
              rel: 'next',
              uri: 'http://bahmni.test/openmrs/ws/rest/v1/admissionLocation/?limit=100&startIndex=100',
            },
          ],
        })
        .mockResolvedValueOnce({ results: [{ ward: { uuid: 'w2' } }] });

      const entries = await getAdmissionLocations();

      expect(entries.map((entry) => entry.ward?.uuid)).toEqual(['w1', 'w2']);
      expect(mockGet).toHaveBeenLastCalledWith(
        '/openmrs/ws/rest/v1/admissionLocation/?limit=100&startIndex=100',
      );
    });
  });

  describe('getAdmissionLocationDetail', () => {
    it('requests the full detail of the ward and returns the response as sent', async () => {
      const response = { ward: { uuid: 'w1' }, totalBeds: 5, bedLayouts: [] };
      mockGet.mockResolvedValueOnce(response);

      await expect(getAdmissionLocationDetail('w1')).resolves.toBe(response);
      expect(mockGet).toHaveBeenCalledWith(
        '/openmrs/ws/rest/v1/admissionLocation/w1',
        { params: { v: 'full' } },
      );
    });

    it('escapes a reserved character of the ward uuid in the path', async () => {
      mockGet.mockResolvedValueOnce({});

      await getAdmissionLocationDetail('a/b?c');

      expect(mockGet.mock.calls[0][0]).toBe(
        '/openmrs/ws/rest/v1/admissionLocation/a%2Fb%3Fc',
      );
    });
  });
});
