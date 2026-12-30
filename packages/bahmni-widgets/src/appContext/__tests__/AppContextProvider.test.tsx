import {
  getDefaultDateFormat,
  DEFAULT_DATE_FORMAT_STORAGE_KEY,
  validateSessionUser,
  isSessionAuthenticated,
} from '@bahmni/services';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AppContextProvider } from '../AppContextProvider';

jest.mock('@bahmni/services', () => ({
  getDefaultDateFormat: jest.fn(),
  DEFAULT_DATE_FORMAT_STORAGE_KEY: 'bahmni.defaultDateFormat',
  validateSessionUser: jest.fn(),
  isSessionAuthenticated: jest.fn(),
  LOGIN_REDIRECT_PATH: '/bahmni-v2/home/login',
}));

const mockGetDefaultDateFormat = getDefaultDateFormat as jest.MockedFunction<
  typeof getDefaultDateFormat
>;
const mockValidateSessionUser = validateSessionUser as jest.MockedFunction<
  typeof validateSessionUser
>;

const mockIsSessionAuthenticated =
  isSessionAuthenticated as jest.MockedFunction<typeof isSessionAuthenticated>;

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
    mockIsSessionAuthenticated.mockResolvedValue(true);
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

    beforeEach(() => {
      mockGetDefaultDateFormat.mockResolvedValue(null);
      delete (globalThis as unknown as { location: unknown }).location;
      (globalThis as unknown as { location: { href: string } }).location = {
        href: '/bahmni-v2/clinical/',
      };
    });

    afterEach(() => {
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
      const event = new Event('pageshow');
      Object.defineProperty(event, 'persisted', { value: persisted });
      globalThis.dispatchEvent(event);
    };

    it('redirects to login when the restored page has no session', async () => {
      mockIsSessionAuthenticated.mockResolvedValue(false);
      renderProvider();

      showPage(true);

      await waitFor(() => {
        expect(globalThis.location.href).toBe('/bahmni-v2/home/login');
      });
    });

    it('stays on the page when the restored page still has a session', async () => {
      renderProvider();

      showPage(true);

      await waitFor(() => {
        expect(mockIsSessionAuthenticated).toHaveBeenCalledTimes(1);
      });
      expect(globalThis.location.href).toBe('/bahmni-v2/clinical/');
    });

    it('does not check the session on a normal page load', () => {
      renderProvider();

      showPage(false);

      expect(mockIsSessionAuthenticated).not.toHaveBeenCalled();
    });

    it('does not check the session on the login page', () => {
      renderProvider(true);

      showPage(true);

      expect(mockIsSessionAuthenticated).not.toHaveBeenCalled();
    });

    it('stops checking once unmounted', () => {
      const { unmount } = renderProvider();
      unmount();

      showPage(true);

      expect(mockIsSessionAuthenticated).not.toHaveBeenCalled();
    });
  });
});
