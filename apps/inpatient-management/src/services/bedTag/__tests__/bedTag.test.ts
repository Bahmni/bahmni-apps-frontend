import { del, get, post } from '@bahmni/services';
import { assignBedTag, getBedTags, unassignBedTag } from '../bedTag';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  get: jest.fn(),
  post: jest.fn(),
  del: jest.fn(),
}));

beforeEach(() => {
  (get as jest.Mock).mockReset();
  (post as jest.Mock).mockReset();
  (del as jest.Mock).mockReset();
});

describe('bed tag services', () => {
  it('BM-DATA-60 / BM-DATA-30: lists the tags with an explicit limit', async () => {
    (get as jest.Mock).mockResolvedValueOnce({
      results: [{ id: 1, uuid: 'u1', name: 'Isolation' }],
    });

    const tags = await getBedTags();

    expect(tags.map((tag) => tag.name)).toEqual(['Isolation']);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('/openmrs/ws/rest/v1/bedTag', {
      params: { limit: 200 },
    });
  });

  it('BM-DATA-30: assigns with the legacy body and deletes by map uuid', async () => {
    (post as jest.Mock).mockResolvedValueOnce({ uuid: 'map-1' });

    await assignBedTag({ bedId: 12, bedTagId: 3 });
    await expect(unassignBedTag('map-1')).resolves.toBeUndefined();
    await unassignBedTag('a/b?c');

    expect(post).toHaveBeenCalledWith('/openmrs/ws/rest/v1/bedTagMap/', {
      bedTag: { id: 3 },
      bed: { id: 12 },
    });
    expect(del).toHaveBeenCalledWith('/openmrs/ws/rest/v1/bedTagMap/map-1');
    expect(del).toHaveBeenLastCalledWith(
      '/openmrs/ws/rest/v1/bedTagMap/a%2Fb%3Fc',
    );
  });

  it('DEF-DATA-27 / BM-DATA-62: assignment resolves only the new map uuid, whatever bed tag the response carries', async () => {
    (post as jest.Mock).mockResolvedValueOnce({
      uuid: 'map-1',
      bedTag: { uuid: 'random', name: null },
    });

    await expect(assignBedTag({ bedId: 12, bedTagId: 3 })).resolves.toEqual({
      uuid: 'map-1',
    });
  });
});
