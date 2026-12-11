import { getCurrentUser } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { queryClientConfig } from '../../config/tanstackQuery';
import { useCurrentUserName } from '../useCurrentUserName';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getCurrentUser: jest.fn(),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient(queryClientConfig)}>
    {children}
  </QueryClientProvider>
);

describe('useCurrentUserName', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("uses the person's display name when available", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({
      username: 'superman',
      display: 'superman',
      person: { display: 'Clark Kent' },
    });

    const { result } = renderHook(() => useCurrentUserName(), { wrapper });

    await waitFor(() => expect(result.current.data).toBe('Clark Kent'));
  });

  it('falls back to the username when there is no person display name', async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({
      username: 'superman',
      display: 'superman',
    });

    const { result } = renderHook(() => useCurrentUserName(), { wrapper });

    await waitFor(() => expect(result.current.data).toBe('superman'));
  });

  it('resolves to an empty name rather than rejecting when the lookup fails', async () => {
    (getCurrentUser as jest.Mock).mockRejectedValue(new Error('boom'));

    const { result } = renderHook(() => useCurrentUserName(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBe('');
  });

  it('resolves to an empty name when there is no current user', async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue(null);

    const { result } = renderHook(() => useCurrentUserName(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBe('');
  });
});
