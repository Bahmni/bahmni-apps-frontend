import {
  getAvailableLocales,
  getLoginBranding,
  getServerTimeZoneMismatch,
  isSessionAuthenticated,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { queryClientConfig } from '../../config/tanstackQuery';
import { useAvailableLocales } from '../useAvailableLocales';
import { useLoginBranding } from '../useLoginBranding';
import { useServerTimeZoneMismatch } from '../useServerTimeZoneMismatch';
import { useSessionCheck } from '../useSessionCheck';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  isSessionAuthenticated: jest.fn(),
  getLoginBranding: jest.fn(),
  getAvailableLocales: jest.fn(),
  getServerTimeZoneMismatch: jest.fn(),
}));

const createWrapper = (client = new QueryClient(queryClientConfig)) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };

describe('login page lookups', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('useSessionCheck', () => {
    it('is pending until the session check settles, then exposes its answer', async () => {
      (isSessionAuthenticated as jest.Mock).mockResolvedValue(true);

      const { result } = renderHook(() => useSessionCheck(), {
        wrapper: createWrapper(),
      });

      expect(result.current.isPending).toBe(true);
      await waitFor(() => expect(result.current.data).toBe(true));
    });

    it('asks again on a later visit instead of reusing an earlier answer', async () => {
      const client = new QueryClient(queryClientConfig);
      (isSessionAuthenticated as jest.Mock)
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false);

      const first = renderHook(() => useSessionCheck(), {
        wrapper: createWrapper(client),
      });
      await waitFor(() => expect(first.result.current.data).toBe(true));
      first.unmount();
      // gcTime 0 drops the unobserved entry on the next tick
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      // e.g. the user logged out and returned to the login page
      const second = renderHook(() => useSessionCheck(), {
        wrapper: createWrapper(client),
      });

      expect(second.result.current.isPending).toBe(true);
      await waitFor(() => expect(second.result.current.data).toBe(false));
    });
  });

  describe('useLoginBranding', () => {
    it('exposes the branding', async () => {
      const branding = { logo: '/logo.png', helpLinkUrl: undefined };
      (getLoginBranding as jest.Mock).mockResolvedValue(branding);

      const { result } = renderHook(() => useLoginBranding(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.data).toEqual(branding));
    });
  });

  describe('useAvailableLocales', () => {
    it('exposes the available locales', async () => {
      const locales = [
        { code: 'en', nativeName: 'English' },
        { code: 'fr', nativeName: 'Français' },
      ];
      (getAvailableLocales as jest.Mock).mockResolvedValue(locales);

      const { result } = renderHook(() => useAvailableLocales(), {
        wrapper: createWrapper(),
      });

      expect(result.current.isPending).toBe(true);
      await waitFor(() => expect(result.current.data).toEqual(locales));
    });
  });

  describe('useServerTimeZoneMismatch', () => {
    it('exposes the mismatch', async () => {
      const mismatch = { serverTime: 'x', serverOffsetMinutes: 330 };
      (getServerTimeZoneMismatch as jest.Mock).mockResolvedValue(mismatch);

      const { result } = renderHook(() => useServerTimeZoneMismatch(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.data).toEqual(mismatch));
    });

    it('treats null as a settled "no mismatch" answer', async () => {
      (getServerTimeZoneMismatch as jest.Mock).mockResolvedValue(null);

      const { result } = renderHook(() => useServerTimeZoneMismatch(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toBeNull();
    });
  });
});
