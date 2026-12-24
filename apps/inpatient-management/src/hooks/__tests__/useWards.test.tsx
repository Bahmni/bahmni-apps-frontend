import { getAdmissionLocations } from '@bahmni/services';
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
} from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { queryClientConfig } from '../../config/tanstackQuery';
import { useWards } from '../useWards';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getAdmissionLocations: jest.fn(),
}));

const mockGetWards = getAdmissionLocations as jest.Mock;

const ward = (name: string) => ({
  ward: { uuid: name, name },
  totalBeds: 1,
  occupiedBeds: 0,
});

const setup = () => {
  // The app's own client defaults (no focus refetch) so that the hook's options are what turns it on.
  const client = new QueryClient({
    defaultOptions: {
      queries: { ...queryClientConfig.defaultOptions?.queries, retry: false },
    },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { wrapper };
};

afterEach(() => {
  jest.useRealTimers();
  mockGetWards.mockReset();
});

describe('useWards', () => {
  it('DEF-WARD-06 / BM-WARD-45, BM-DATA-64: wards come back sorted by name, numerically aware, whatever the API order', async () => {
    mockGetWards.mockResolvedValue(
      ['Pediatric Ward', 'Emergency', 'General Ward', 'Ward 10', 'Ward 2'].map(
        ward,
      ),
    );
    const { wrapper } = setup();

    const { result } = renderHook(() => useWards(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((item) => item.name)).toEqual([
      'Emergency',
      'General Ward',
      'Pediatric Ward',
      'Ward 2',
      'Ward 10',
    ]);
  });

  it('BM-DATA-44 / BM-DATA-45: two simultaneous mounts make one request; a later remount refetches although the data is fresh, showing the loaded wards until the new ones arrive', async () => {
    mockGetWards.mockResolvedValueOnce([ward('A')]);
    const { wrapper } = setup();
    const first = renderHook(() => useWards(), { wrapper });
    const second = renderHook(() => useWards(), { wrapper });
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    expect(mockGetWards).toHaveBeenCalledTimes(1);
    first.unmount();
    second.unmount();

    mockGetWards.mockResolvedValueOnce([ward('A'), ward('B')]);
    const remounted = renderHook(() => useWards(), { wrapper });

    expect(remounted.result.current.data).toHaveLength(1);
    await waitFor(() => expect(remounted.result.current.data).toHaveLength(2));
    expect(mockGetWards).toHaveBeenCalledTimes(2);
  });

  it('BM-WARD-23, BM-DATA-46: a refocus within 30 s does not refetch, a refocus after a hidden (paused) tab went stale does, then the 30 s interval runs again', async () => {
    jest.useFakeTimers();
    mockGetWards.mockResolvedValue([ward('A')]);
    const { wrapper } = setup();
    renderHook(() => useWards(), { wrapper });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(mockGetWards).toHaveBeenCalledTimes(1);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(10_000);
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    expect(mockGetWards).toHaveBeenCalledTimes(1);

    await act(async () => {
      focusManager.setFocused(false);
      await jest.advanceTimersByTimeAsync(35_000);
    });
    expect(mockGetWards).toHaveBeenCalledTimes(1);

    await act(async () => {
      focusManager.setFocused(true);
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(mockGetWards).toHaveBeenCalledTimes(2);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(30_000);
    });
    expect(mockGetWards).toHaveBeenCalledTimes(3);
  });
});
