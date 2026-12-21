import { getSqlSearchRows } from '../sqlSearchService';

const mockGet = jest.fn();

jest.mock('../../api', () => ({
  get: (...args: unknown[]) => mockGet(...args),
}));

describe('getSqlSearchRows', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('sends the handler, the full representation and the given params, and returns the rows as sent', async () => {
    const rows = [{ Bed: 'G1' }, { Bed: 'G2' }];
    mockGet.mockResolvedValueOnce(rows);

    await expect(
      getSqlSearchRows<{ Bed: string }>('wardPatients', {
        location_name: 'Room-1',
      }),
    ).resolves.toBe(rows);
    expect(mockGet).toHaveBeenCalledWith('/openmrs/ws/rest/v1/bahmnicore/sql', {
      params: { q: 'wardPatients', v: 'full', location_name: 'Room-1' },
    });
  });

  it('sends only the handler and the full representation without extra params', async () => {
    mockGet.mockResolvedValueOnce([]);

    await getSqlSearchRows('h');

    expect(mockGet).toHaveBeenCalledWith('/openmrs/ws/rest/v1/bahmnicore/sql', {
      params: { q: 'h', v: 'full' },
    });
  });
});
