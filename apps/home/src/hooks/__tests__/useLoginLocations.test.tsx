import {
  getAvailableLocations,
  getCurrentUser,
  getProviderLoginLocations,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { queryClientConfig } from '../../config/tanstackQuery';
import { useLoginLocations } from '../useLoginLocations';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getAvailableLocations: jest.fn(),
  getCurrentUser: jest.fn(),
  getProviderLoginLocations: jest.fn(),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient(queryClientConfig)}>
    {children}
  </QueryClientProvider>
);

const location = (display: string, uuid: string) => ({
  name: display,
  display,
  uuid,
});

describe('useLoginLocations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getCurrentUser as jest.Mock).mockResolvedValue({ uuid: 'user-uuid' });
    (getProviderLoginLocations as jest.Mock).mockResolvedValue([]);
  });

  it('sorts the available locations alphabetically by display name', async () => {
    (getAvailableLocations as jest.Mock).mockResolvedValue([
      location('Ward B', 'uuid-b'),
      location('Admissions', 'uuid-a'),
      location('ward a', 'uuid-lower-a'),
    ]);

    const { result } = renderHook(() => useLoginLocations(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((loc) => loc.display)).toEqual(
      ['Admissions', 'Ward B', 'ward a'].sort((a, b) => a.localeCompare(b)),
    );
  });

  it('narrows the list to the provider login locations when any are assigned', async () => {
    (getAvailableLocations as jest.Mock).mockResolvedValue([
      location('Admissions', 'uuid-a'),
      location('Ward B', 'uuid-b'),
    ]);
    (getProviderLoginLocations as jest.Mock).mockResolvedValue([
      { uuid: 'uuid-b', display: 'Ward B' },
    ]);

    const { result } = renderHook(() => useLoginLocations(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([location('Ward B', 'uuid-b')]);
  });

  it('uses the full list when the provider has no assigned login locations', async () => {
    (getAvailableLocations as jest.Mock).mockResolvedValue([
      location('Admissions', 'uuid-a'),
    ]);
    (getProviderLoginLocations as jest.Mock).mockResolvedValue([]);

    const { result } = renderHook(() => useLoginLocations(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([location('Admissions', 'uuid-a')]);
  });

  it('falls back to the full list when the provider lookup fails', async () => {
    (getAvailableLocations as jest.Mock).mockResolvedValue([
      location('Admissions', 'uuid-a'),
    ]);
    (getProviderLoginLocations as jest.Mock).mockRejectedValue(
      new Error('provider lookup failed'),
    );

    const { result } = renderHook(() => useLoginLocations(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([location('Admissions', 'uuid-a')]);
  });

  it('resolves with an empty list when none are available', async () => {
    (getAvailableLocations as jest.Mock).mockResolvedValue([]);

    const { result } = renderHook(() => useLoginLocations(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([]);
  });

  it('reports an error when the location list fails to load', async () => {
    (getAvailableLocations as jest.Mock).mockRejectedValue(
      new Error('Network Error'),
    );

    const { result } = renderHook(() => useLoginLocations(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('does not narrow the list when there is no current user', async () => {
    (getAvailableLocations as jest.Mock).mockResolvedValue([
      location('Admissions', 'uuid-a'),
    ]);
    (getCurrentUser as jest.Mock).mockResolvedValue(null);

    const { result } = renderHook(() => useLoginLocations(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getProviderLoginLocations).not.toHaveBeenCalled();
    expect(result.current.data).toEqual([location('Admissions', 'uuid-a')]);
  });
});
