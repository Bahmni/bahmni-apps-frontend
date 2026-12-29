import { getSqlSearchRows } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useRoomPatientList } from '../useRoomPatientList';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getSqlSearchRows: jest.fn(),
}));

const mockGetList = getSqlSearchRows as jest.Mock;

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

afterEach(() => mockGetList.mockReset());

describe('useRoomPatientList', () => {
  it.each([
    [undefined, 'Room-1'],
    ['', 'Room-1'],
    ['wardPatients', undefined],
    ['wardPatients', ''],
  ])(
    'DEF-DATA-10 / DEF-BED-10 / BM-BED-29 / BM-DATA-34: handler %p and room %p do not fetch',
    (handler, roomName) => {
      const { result } = renderHook(
        () => useRoomPatientList(handler, roomName),
        {
          wrapper,
        },
      );

      expect(result.current.fetchStatus).toBe('idle');
      expect(mockGetList).not.toHaveBeenCalled();
    },
  );

  it('BM-DATA-34: with the handler and the room it fetches that room once', async () => {
    mockGetList.mockResolvedValue([{ Bed: 'G1' }]);

    const { result } = renderHook(
      () => useRoomPatientList('wardPatients', 'Room-1'),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockGetList).toHaveBeenCalledTimes(1);
    expect(mockGetList).toHaveBeenCalledWith('wardPatients', {
      location_name: 'Room-1',
    });
    expect(result.current.data).toEqual({
      headings: ['Bed'],
      rows: [{ Bed: 'G1' }],
    });
  });
});
