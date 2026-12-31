import {
  getDefaultDateFormat,
  DEFAULT_DATE_FORMAT_STORAGE_KEY,
  validateSessionUser,
  getSessionStatus,
  SessionStatus,
} from '@bahmni/services';
import { act, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AppContextProvider } from '../AppContextProvider';

jest.mock('@bahmni/services', () => ({
  getDefaultDateFormat: jest.fn(),
  DEFAULT_DATE_FORMAT_STORAGE_KEY: 'bahmni.defaultDateFormat',
  validateSessionUser: jest.fn(),
  getSessionStatus: jest.fn(),
  redirectToLogin: () => globalThis.location.replace('/bahmni-v2/home/login'),
}));

const mockGetDefaultDateFormat = getDefaultDateFormat as jest.MockedFunction<
  typeof getDefaultDateFormat
>;
const mockValidateSessionUser = validateSessionUser as jest.MockedFunction<
  typeof validateSessionUser
>;

const mockGetSessionStatus = getSessionStatus as jest.MockedFunction<
  typeof getSessionStatus
>;

const setVisibility = (state: DocumentVisibilityState) => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
};

describe('AppContextProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    mockValidateSessionUser.mockResolvedValue(undefined);
    mockGetSessionStatus.mockResolvedValue('authenticated');
    setVisibility('visible');
  });

  it('renders children', () => {
    mockGetDefaultDateFormat.mockResolvedValueOnce('DD/MM/YYYY');

    render(
      <AppContextProvider>
        <div data-testid="child">child content</div>
      </AppContextProvider>,
    );

    expect(screen.getByTestId('child')).toBeInTheDocument();
  });

  it('calls getDefaultDateFormat on mount', async () => {
    mockGetDefaultDateFormat.mockResolvedValueOnce('DD/MM/YYYY');

    render(
      <AppContextProvider>
        <div />
      </AppContextProvider>,
    );

    await waitFor(() => {
      expect(mockGetDefaultDateFormat).toHaveBeenCalledTimes(1);
    });
  });

  it('stores the date format in localStorage when format is returned', async () => {
    mockGetDefaultDateFormat.mockResolvedValueOnce('DD/MM/YYYY');

    render(
      <AppContextProvider>
        <div />
      </AppContextProvider>,
    );

    await waitFor(() => {
      expect(localStorage.getItem(DEFAULT_DATE_FORMAT_STORAGE_KEY)).toBe(
        'DD/MM/YYYY',
      );
    });
  });

  it('does not store anything in localStorage when format is null', async () => {
    mockGetDefaultDateFormat.mockResolvedValueOnce(null);

    render(
      <AppContextProvider>
        <div />
      </AppContextProvider>,
    );

    await waitFor(() => {
      expect(mockGetDefaultDateFormat).toHaveBeenCalledTimes(1);
    });

    expect(localStorage.getItem(DEFAULT_DATE_FORMAT_STORAGE_KEY)).toBeNull();
  });

  describe('with skipAuthenticatedCalls', () => {
    beforeEach(() => {
      mockGetDefaultDateFormat.mockResolvedValue('DD/MM/YYYY');
    });

    it('does not load the default date format', () => {
      render(
        <AppContextProvider skipAuthenticatedCalls>
          <div />
        </AppContextProvider>,
      );

      expect(mockGetDefaultDateFormat).not.toHaveBeenCalled();
    });

    it('does not validate the session user when the tab becomes visible', () => {
      render(
        <AppContextProvider skipAuthenticatedCalls>
          <div />
        </AppContextProvider>,
      );

      document.dispatchEvent(new Event('visibilitychange'));

      expect(mockValidateSessionUser).not.toHaveBeenCalled();
    });

    it('loads the default date format once it turns false', async () => {
      const { rerender } = render(
        <AppContextProvider skipAuthenticatedCalls>
          <div />
        </AppContextProvider>,
      );
      expect(mockGetDefaultDateFormat).not.toHaveBeenCalled();

      rerender(
        <AppContextProvider skipAuthenticatedCalls={false}>
          <div />
        </AppContextProvider>,
      );

      await waitFor(() => {
        expect(mockGetDefaultDateFormat).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('session user validation', () => {
    beforeEach(() => {
      mockGetDefaultDateFormat.mockResolvedValue(null);
    });

    const renderProvider = () =>
      render(
        <AppContextProvider>
          <div />
        </AppContextProvider>,
      );

    // An app still starting up is when the session is least reliable to read,
    // and validating there logged out users who had done nothing wrong.
    it('does not validate on mount alone', () => {
      renderProvider();

      expect(mockValidateSessionUser).not.toHaveBeenCalled();
    });

    it('validates when the tab becomes visible', () => {
      renderProvider();

      document.dispatchEvent(new Event('visibilitychange'));

      expect(mockValidateSessionUser).toHaveBeenCalledTimes(1);
    });

    it('does not validate when the tab is being hidden', () => {
      renderProvider();
      mockValidateSessionUser.mockClear();
      setVisibility('hidden');

      document.dispatchEvent(new Event('visibilitychange'));

      expect(mockValidateSessionUser).not.toHaveBeenCalled();
    });

    it('stops validating once unmounted', () => {
      const { unmount } = renderProvider();
      unmount();
      mockValidateSessionUser.mockClear();

      document.dispatchEvent(new Event('visibilitychange'));

      expect(mockValidateSessionUser).not.toHaveBeenCalled();
    });

    it('surfaces a validation failure without breaking the app', async () => {
      const consoleError = jest
        .spyOn(console, 'error')
        .mockImplementation(() => undefined);
      mockValidateSessionUser.mockRejectedValueOnce(new Error('logout failed'));

      renderProvider();
      document.dispatchEvent(new Event('visibilitychange'));

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith(
          'Failed to validate the session user:',
          expect.any(Error),
        );
      });
      expect(screen.queryByText('logout failed')).not.toBeInTheDocument();
      consoleError.mockRestore();
    });
  });

  describe('restore from the back/forward cache', () => {
    const originalLocation = globalThis.location;
    const replace = jest.fn();

    beforeEach(() => {
      mockGetDefaultDateFormat.mockResolvedValue(null);
      replace.mockClear();
      delete (globalThis as unknown as { location: unknown }).location;
      (globalThis as unknown as { location: Partial<Location> }).location = {
        href: '/bahmni-v2/clinical/',
        replace,
      };
    });

    afterEach(() => {
      document.documentElement.style.visibility = '';
      (globalThis as unknown as { location: Location }).location =
        originalLocation;
    });

    const renderProvider = (skipAuthenticatedCalls = false) =>
      render(
        <AppContextProvider skipAuthenticatedCalls={skipAuthenticatedCalls}>
          <div />
        </AppContextProvider>,
      );

    const showPage = (persisted: boolean) => {
      globalThis.dispatchEvent(
        new PageTransitionEvent('pageshow', { persisted }),
      );
    };

    const flushPromises = () => act(async () => {});

    it('redirects to login when the restored page has no session', async () => {
      mockGetSessionStatus.mockResolvedValue('expired');
      renderProvider();

      showPage(true);
      await flushPromises();

      expect(replace).toHaveBeenCalledTimes(1);
      expect(replace).toHaveBeenCalledWith('/bahmni-v2/home/login');
    });

    it('hides the restored page until the session check returns', async () => {
      let resolveCheck: (status: SessionStatus) => void = () => undefined;
      mockGetSessionStatus.mockReturnValue(
        new Promise<SessionStatus>((resolve) => {
          resolveCheck = resolve;
        }),
      );
      renderProvider();

      showPage(true);
      expect(document.documentElement.style.visibility).toBe('hidden');

      resolveCheck('authenticated');
      await flushPromises();
      expect(document.documentElement.style.visibility).toBe('');
    });

    it('stays hidden while redirecting when the session has ended', async () => {
      mockGetSessionStatus.mockResolvedValue('expired');
      renderProvider();

      showPage(true);
      await flushPromises();

      expect(document.documentElement.style.visibility).toBe('hidden');
    });

    it('stays on the page when the restored page still has a session', async () => {
      mockGetSessionStatus.mockResolvedValue('authenticated');
      renderProvider();

      showPage(true);
      await flushPromises();

      expect(mockGetSessionStatus).toHaveBeenCalledTimes(1);
      expect(replace).not.toHaveBeenCalled();
    });

    it('does not check the session on a normal page load', async () => {
      renderProvider();

      showPage(false);
      await flushPromises();

      expect(mockGetSessionStatus).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();
    });

    it('does not check the session on the login page', async () => {
      renderProvider(true);

      showPage(true);
      await flushPromises();

      expect(mockGetSessionStatus).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();
    });

    it('starts checking once skipAuthenticatedCalls turns false', async () => {
      mockGetSessionStatus.mockResolvedValue('expired');
      const { rerender } = renderProvider(true);

      showPage(true);
      await flushPromises();
      expect(mockGetSessionStatus).not.toHaveBeenCalled();

      rerender(
        <AppContextProvider skipAuthenticatedCalls={false}>
          <div />
        </AppContextProvider>,
      );
      showPage(true);
      await flushPromises();

      expect(mockGetSessionStatus).toHaveBeenCalledTimes(1);
      expect(replace).toHaveBeenCalledWith('/bahmni-v2/home/login');
    });

    it('stops checking once unmounted', async () => {
      const { unmount } = renderProvider();
      unmount();

      showPage(true);
      await flushPromises();

      expect(mockGetSessionStatus).not.toHaveBeenCalled();
    });

    it('still redirects when the session has ended while unmounted mid-check', async () => {
      let resolveCheck: (status: SessionStatus) => void = () => undefined;
      mockGetSessionStatus.mockReturnValue(
        new Promise<SessionStatus>((resolve) => {
          resolveCheck = resolve;
        }),
      );
      const { unmount } = renderProvider();

      showPage(true);
      unmount();
      resolveCheck('expired');
      await flushPromises();

      expect(mockGetSessionStatus).toHaveBeenCalledTimes(1);
      expect(replace).toHaveBeenCalledWith('/bahmni-v2/home/login');
    });

    describe('when the server cannot be reached', () => {
      beforeEach(() => jest.useFakeTimers());
      afterEach(() => jest.useRealTimers());

      it('keeps the restored page hidden and does not redirect', async () => {
        mockGetSessionStatus.mockResolvedValue('unknown');
        renderProvider();

        showPage(true);
        await flushPromises();

        expect(document.documentElement.style.visibility).toBe('hidden');
        expect(replace).not.toHaveBeenCalled();
      });

      it('retries after a delay and shows the page once the session is confirmed', async () => {
        mockGetSessionStatus
          .mockResolvedValueOnce('unknown')
          .mockResolvedValueOnce('authenticated');
        renderProvider();

        showPage(true);
        await flushPromises();
        expect(document.documentElement.style.visibility).toBe('hidden');

        await act(async () => {
          jest.advanceTimersByTime(5000);
        });

        expect(mockGetSessionStatus).toHaveBeenCalledTimes(2);
        expect(document.documentElement.style.visibility).toBe('');
      });

      it('redirects when a retry finds the session has ended', async () => {
        mockGetSessionStatus
          .mockResolvedValueOnce('unknown')
          .mockResolvedValueOnce('expired');
        renderProvider();

        showPage(true);
        await flushPromises();
        await act(async () => {
          jest.advanceTimersByTime(5000);
        });

        expect(replace).toHaveBeenCalledWith('/bahmni-v2/home/login');
      });

      it('retries as soon as the browser comes back online', async () => {
        mockGetSessionStatus
          .mockResolvedValueOnce('unknown')
          .mockResolvedValueOnce('authenticated');
        renderProvider();

        showPage(true);
        await flushPromises();
        globalThis.dispatchEvent(new Event('online'));
        await flushPromises();

        expect(mockGetSessionStatus).toHaveBeenCalledTimes(2);
        expect(document.documentElement.style.visibility).toBe('');
      });

      it('stops retrying once unmounted', async () => {
        mockGetSessionStatus.mockResolvedValue('unknown');
        const { unmount } = renderProvider();

        showPage(true);
        await flushPromises();
        unmount();
        await act(async () => {
          jest.advanceTimersByTime(20000);
        });

        expect(mockGetSessionStatus).toHaveBeenCalledTimes(1);
      });
    });
  });
});
