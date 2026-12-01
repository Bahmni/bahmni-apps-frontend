import {
  getDefaultDateFormat,
  DEFAULT_DATE_FORMAT_STORAGE_KEY,
  validateSessionUser,
} from '@bahmni/services';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useLocation } from 'react-router';
import { AppContextProvider } from '../AppContextProvider';

jest.mock('@bahmni/services', () => ({
  getDefaultDateFormat: jest.fn(),
  DEFAULT_DATE_FORMAT_STORAGE_KEY: 'bahmni.defaultDateFormat',
  LOGIN_ROUTE_PATH: jest.requireActual('@bahmni/services').LOGIN_ROUTE_PATH,
  validateSessionUser: jest.fn(),
}));

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: jest.fn(),
  useNavigate: jest.fn(),
  useLocation: jest.fn(),
}));

const mockGetDefaultDateFormat = getDefaultDateFormat as jest.MockedFunction<
  typeof getDefaultDateFormat
>;
const mockValidateSessionUser = validateSessionUser as jest.MockedFunction<
  typeof validateSessionUser
>;

const mockUseLocation = useLocation as jest.Mock;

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
    mockUseLocation.mockReturnValue({ pathname: '/home/' });
    mockValidateSessionUser.mockResolvedValue(undefined);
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

  describe('on the login page', () => {
    beforeEach(() => {
      mockUseLocation.mockReturnValue({ pathname: '/home/login' });
      mockGetDefaultDateFormat.mockResolvedValue('DD/MM/YYYY');
    });

    // The date format endpoint needs a session; without one the server's 401
    // Basic-auth challenge raises a browser login dialog on the login page.
    it('does not load the default date format', () => {
      render(
        <AppContextProvider>
          <div />
        </AppContextProvider>,
      );

      expect(mockGetDefaultDateFormat).not.toHaveBeenCalled();
    });

    it('does not validate the session user when the tab becomes visible', () => {
      render(
        <AppContextProvider>
          <div />
        </AppContextProvider>,
      );

      document.dispatchEvent(new Event('visibilitychange'));

      expect(mockValidateSessionUser).not.toHaveBeenCalled();
    });

    it('treats a trailing slash as the login page too', () => {
      mockUseLocation.mockReturnValue({ pathname: '/home/login/' });

      render(
        <AppContextProvider>
          <div />
        </AppContextProvider>,
      );

      expect(mockGetDefaultDateFormat).not.toHaveBeenCalled();
    });

    it('matches the login route case-insensitively, like the router', () => {
      mockUseLocation.mockReturnValue({ pathname: '/home/Login' });

      render(
        <AppContextProvider>
          <div />
        </AppContextProvider>,
      );

      expect(mockGetDefaultDateFormat).not.toHaveBeenCalled();
    });

    it.each(['/clinical/login', '/home/loginx', '/home/login/extra'])(
      'still loads the default date format on %s',
      async (pathname) => {
        mockUseLocation.mockReturnValue({ pathname });

        render(
          <AppContextProvider>
            <div />
          </AppContextProvider>,
        );

        await waitFor(() => {
          expect(mockGetDefaultDateFormat).toHaveBeenCalledTimes(1);
        });
      },
    );

    it('loads the default date format once the user leaves the login page', async () => {
      const { rerender } = render(
        <AppContextProvider>
          <div />
        </AppContextProvider>,
      );
      expect(mockGetDefaultDateFormat).not.toHaveBeenCalled();

      mockUseLocation.mockReturnValue({ pathname: '/home/' });
      rerender(
        <AppContextProvider>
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
});
