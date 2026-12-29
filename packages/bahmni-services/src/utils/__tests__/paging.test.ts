import { getAllPages } from '../paging';

const mockGet = jest.fn();

jest.mock('../../api', () => ({
  get: (...args: unknown[]) => mockGet(...args),
}));

describe('getAllPages', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('requests the first page with an explicit limit next to the given params', async () => {
    mockGet.mockResolvedValueOnce({ results: [{ id: 1 }] });

    const items = await getAllPages('/list', { s: 'q' });

    expect(items).toEqual([{ id: 1 }]);
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith('/list', {
      params: { s: 'q', limit: 200 },
    });
  });

  it('follows the next links as same-origin paths until the list is complete', async () => {
    mockGet
      .mockResolvedValueOnce({
        results: [{ id: 1 }],
        links: [
          { rel: 'self', uri: 'http://host.test/list' },
          {
            rel: 'next',
            uri: 'http://host.test/openmrs/ws/rest/v1/list/?limit=100&startIndex=100',
          },
        ],
      })
      .mockResolvedValueOnce({ results: [{ id: 2 }] });

    const items = await getAllPages('/list');

    expect(items).toEqual([{ id: 1 }, { id: 2 }]);
    expect(mockGet).toHaveBeenLastCalledWith(
      '/openmrs/ws/rest/v1/list/?limit=100&startIndex=100',
    );
  });

  it('resolves an empty list when the response has no results', async () => {
    mockGet.mockResolvedValueOnce({});

    await expect(getAllPages('/list')).resolves.toEqual([]);
  });
});
