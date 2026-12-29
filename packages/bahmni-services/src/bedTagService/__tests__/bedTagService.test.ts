import { assignBedTag, getBedTags, unassignBedTag } from '../bedTagService';

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockDel = jest.fn();

jest.mock('../../api', () => ({
  get: (...args: unknown[]) => mockGet(...args),
  post: (...args: unknown[]) => mockPost(...args),
  del: (...args: unknown[]) => mockDel(...args),
}));

describe('bedTagService', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockDel.mockReset();
  });

  describe('getBedTags', () => {
    it('lists the tags with an explicit limit', async () => {
      const tag = { id: 1, uuid: 'u1', name: 'Isolation' };
      mockGet.mockResolvedValueOnce({ results: [tag] });

      await expect(getBedTags()).resolves.toEqual([tag]);
      expect(mockGet).toHaveBeenCalledTimes(1);
      expect(mockGet).toHaveBeenCalledWith('/openmrs/ws/rest/v1/bedTag', {
        params: { limit: 200 },
      });
    });

    it('follows the next links until the list is complete', async () => {
      mockGet
        .mockResolvedValueOnce({
          results: [{ id: 1, uuid: 'u1', name: 'A' }],
          links: [
            {
              rel: 'next',
              uri: 'http://bahmni.test/openmrs/ws/rest/v1/bedTag?limit=100&startIndex=100',
            },
          ],
        })
        .mockResolvedValueOnce({ results: [{ id: 2, uuid: 'u2', name: 'B' }] });

      const tags = await getBedTags();

      expect(tags.map((tag) => tag.name)).toEqual(['A', 'B']);
    });
  });

  describe('assignBedTag', () => {
    it('posts the legacy body to the URL with the trailing slash', async () => {
      mockPost.mockResolvedValueOnce({ uuid: 'map-1' });

      await assignBedTag({ bedId: 12, bedTagId: 3 });

      expect(mockPost).toHaveBeenCalledWith('/openmrs/ws/rest/v1/bedTagMap/', {
        bedTag: { id: 3 },
        bed: { id: 12 },
      });
    });

    it('resolves only the new map uuid, whatever bed tag the response carries', async () => {
      mockPost.mockResolvedValueOnce({
        uuid: 'map-1',
        bedTag: { uuid: 'random', name: null },
      });

      await expect(assignBedTag({ bedId: 12, bedTagId: 3 })).resolves.toEqual({
        uuid: 'map-1',
      });
    });
  });

  describe('unassignBedTag', () => {
    it('deletes by map uuid and resolves nothing', async () => {
      await expect(unassignBedTag('map-1')).resolves.toBeUndefined();

      expect(mockDel).toHaveBeenCalledWith(
        '/openmrs/ws/rest/v1/bedTagMap/map-1',
      );
    });

    it('escapes a reserved character of the map uuid', async () => {
      await unassignBedTag('a/b?c');

      expect(mockDel).toHaveBeenCalledWith(
        '/openmrs/ws/rest/v1/bedTagMap/a%2Fb%3Fc',
      );
    });
  });
});
