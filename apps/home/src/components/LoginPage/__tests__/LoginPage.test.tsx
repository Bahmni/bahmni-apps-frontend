import {
  getLoginBranding,
  getServerTimeZoneMismatch,
  isSessionAuthenticated,
  login,
  LOCATION_ROUTE_PATH,
  LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
  LOGIN_ROUTE_PATH,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { MemoryRouter, Route, Routes } from 'react-router';
import { queryClientConfig } from '../../../config/tanstackQuery';
import { LoginPage } from '../LoginPage';

expect.extend(toHaveNoViolations);

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  login: jest.fn(),
  isSessionAuthenticated: jest.fn(),
  getLoginBranding: jest.fn(),
  getServerTimeZoneMismatch: jest.fn(),
}));

const DEFAULT_BRANDING = {
  logo: undefined,
  helpLinkUrl: undefined,
  adminLinkUrl: undefined,
};

// Rendered inside act so the page's mount-time lookups settle before the test
// starts asserting.
const renderPage = async () => {
  let view: ReturnType<typeof render> | undefined;
  await act(async () => {
    view = render(
      <QueryClientProvider client={new QueryClient(queryClientConfig)}>
        <MemoryRouter initialEntries={[LOGIN_ROUTE_PATH]}>
          <Routes>
            <Route path={LOGIN_ROUTE_PATH} element={<LoginPage />} />
            <Route
              path={LOCATION_ROUTE_PATH}
              element={<div data-testid="location-page" />}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  });
  return view as ReturnType<typeof render>;
};

const waitForForm = () => screen.findByTestId('login-form');
const usernameField = () => screen.getByLabelText(/^Username/);
const passwordField = () => screen.getByLabelText(/^Password/);

const fillAndSubmit = async (
  user: ReturnType<typeof userEvent.setup>,
  username = 'superman',
  password = 'Admin123',
) => {
  await user.type(usernameField(), username);
  await user.type(passwordField(), password);
  await user.click(screen.getByRole('button', { name: 'Login' }));
};

describe('LoginPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (isSessionAuthenticated as jest.Mock).mockResolvedValue(false);
    (getLoginBranding as jest.Mock).mockResolvedValue(DEFAULT_BRANDING);
    (getServerTimeZoneMismatch as jest.Mock).mockResolvedValue(null);
    (login as jest.Mock).mockResolvedValue({ authenticated: true });
  });

  describe('session check', () => {
    it('shows the card spinner and no form until the check resolves', async () => {
      let resolveCheck: (authenticated: boolean) => void = () => undefined;
      (isSessionAuthenticated as jest.Mock).mockReturnValue(
        new Promise<boolean>((resolve) => {
          resolveCheck = resolve;
        }),
      );

      await renderPage();

      expect(screen.getByTestId('login-spinner')).toBeInTheDocument();
      expect(screen.queryByTestId('login-form')).toBeNull();
      expect(screen.getByTestId('login-card')).toHaveAttribute(
        'aria-busy',
        'true',
      );

      resolveCheck(false);
      expect(await waitForForm()).toBeInTheDocument();
      expect(screen.queryByTestId('login-spinner')).toBeNull();
    });

    it('keeps the header and footer visible while checking', async () => {
      (isSessionAuthenticated as jest.Mock).mockReturnValue(
        new Promise(() => undefined),
      );

      await renderPage();

      expect(screen.getByRole('banner')).toBeInTheDocument();
      expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    });

    it('redirects to the location page when the user is already logged in', async () => {
      (isSessionAuthenticated as jest.Mock).mockResolvedValue(true);

      await renderPage();

      expect(await screen.findByTestId('location-page')).toBeInTheDocument();
      expect(screen.queryByTestId('login-form')).toBeNull();
    });
  });

  describe('logging in', () => {
    it('sends the credentials and goes to the location page on success', async () => {
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      await fillAndSubmit(user);

      expect(login).toHaveBeenCalledWith({
        username: 'superman',
        password: 'Admin123',
      });
      expect(await screen.findByTestId('location-page')).toBeInTheDocument();
    });

    it('shows the spinner over the form while the request is in flight', async () => {
      let resolveLogin: (value: unknown) => void = () => undefined;
      (login as jest.Mock).mockReturnValue(
        new Promise((resolve) => {
          resolveLogin = resolve;
        }),
      );
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      await fillAndSubmit(user);

      expect(screen.getByTestId('login-spinner')).toBeInTheDocument();
      expect(screen.getByTestId('login-card')).toHaveAttribute(
        'aria-busy',
        'true',
      );

      resolveLogin({ authenticated: true });
      await screen.findByTestId('location-page');
    });

    it('does not call login when required fields are empty', async () => {
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      await user.click(screen.getByRole('button', { name: 'Login' }));

      expect(login).not.toHaveBeenCalled();
      expect(screen.getByText('Username is required')).toBeInTheDocument();
    });

    it('shows one invalid-credentials message without marking either field, and stays on the page', async () => {
      (login as jest.Mock).mockRejectedValue(
        new Error(LOGIN_INVALID_CREDENTIALS_ERROR_KEY),
      );
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      await fillAndSubmit(user, 'superman', 'wrong');

      expect(
        await screen.findByTestId('login-error-message'),
      ).toHaveTextContent('Invalid username or password');
      expect(usernameField()).not.toHaveAttribute('aria-invalid', 'true');
      expect(passwordField()).not.toHaveAttribute('aria-invalid', 'true');
      expect(screen.queryByTestId('location-page')).toBeNull();
      expect(screen.queryByTestId('login-spinner')).toBeNull();
    });

    it.each([
      ['invalid credentials', new Error(LOGIN_INVALID_CREDENTIALS_ERROR_KEY)],
      ['another failure', new Error('Network Error')],
    ])(
      'returns keyboard focus to the username field after %s',
      async (_, failure) => {
        (login as jest.Mock).mockRejectedValue(failure);
        const user = userEvent.setup();
        await renderPage();
        await waitForForm();

        await fillAndSubmit(user, 'superman', 'wrong');
        await screen.findByTestId('login-error-message');

        expect(usernameField()).toHaveFocus();
      },
    );

    it('keeps the entered values after a rejected attempt', async () => {
      (login as jest.Mock).mockRejectedValue(
        new Error(LOGIN_INVALID_CREDENTIALS_ERROR_KEY),
      );
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      await fillAndSubmit(user, 'superman', 'wrong');
      await screen.findByText('Invalid username or password');

      expect(usernameField()).toHaveValue('superman');
      expect(passwordField()).toHaveValue('wrong');
    });

    it('shows a generic error for other failures without marking the fields', async () => {
      (login as jest.Mock).mockRejectedValue(new Error('Network Error'));
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      await fillAndSubmit(user);

      expect(
        await screen.findByText('Unable to log in. Please try again.'),
      ).toBeInTheDocument();
      expect(usernameField()).not.toHaveAttribute('aria-invalid', 'true');
      expect(screen.queryByTestId('location-page')).toBeNull();
    });

    it('clears the previous error when submitting again', async () => {
      (login as jest.Mock)
        .mockRejectedValueOnce(new Error(LOGIN_INVALID_CREDENTIALS_ERROR_KEY))
        .mockResolvedValueOnce({ authenticated: true });
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      await fillAndSubmit(user, 'superman', 'wrong');
      await screen.findByText('Invalid username or password');
      await user.click(screen.getByRole('button', { name: 'Login' }));

      expect(await screen.findByTestId('location-page')).toBeInTheDocument();
    });
  });

  describe('branding', () => {
    it('shows no logo when none is configured', async () => {
      await renderPage();
      await waitForForm();

      expect(screen.queryByRole('img', { name: 'Bahmni EMR logo' })).toBeNull();
      expect(screen.getByRole('banner')).toBeInTheDocument();
    });

    it('shows the configured logo', async () => {
      (getLoginBranding as jest.Mock).mockResolvedValue({
        ...DEFAULT_BRANDING,
        logo: '/bahmni_config/openmrs/apps/home/v2/logo.png',
      });
      await renderPage();
      await waitForForm();

      await waitFor(() =>
        expect(
          screen.getByRole('img', { name: 'Bahmni EMR logo' }),
        ).toHaveAttribute(
          'src',
          '/bahmni_config/openmrs/apps/home/v2/logo.png',
        ),
      );
    });

    it('hides the help section when no help or admin link is configured', async () => {
      await renderPage();
      await waitForForm();

      expect(screen.queryByTestId('login-help')).toBeNull();
    });

    it('shows the help section with the configured links', async () => {
      (getLoginBranding as jest.Mock).mockResolvedValue({
        ...DEFAULT_BRANDING,
        helpLinkUrl: 'https://help.example.org',
        adminLinkUrl: 'mailto:admin@example.org',
      });
      await renderPage();
      await waitForForm();

      expect(await screen.findByTestId('login-help')).toHaveTextContent(
        'Need help logging in? View our Help Guide or contact your administrator.',
      );
    });

    it('still renders the page when branding falls back to defaults', async () => {
      (getLoginBranding as jest.Mock).mockResolvedValue(DEFAULT_BRANDING);

      await renderPage();

      expect(await waitForForm()).toBeInTheDocument();
    });
  });

  describe('time zone warning', () => {
    const mismatch = {
      serverTime: '06/15/26 03:30:00 PM IST',
      serverOffsetMinutes: 330,
    };

    it('shows the warning above the card when the server and browser offsets differ', async () => {
      (getServerTimeZoneMismatch as jest.Mock).mockResolvedValue(mismatch);
      await renderPage();
      await waitForForm();

      const warning = await screen.findByTestId('login-timezone-warning');
      expect(warning).toHaveTextContent('Timezone mismatch detected');
      expect(warning).toHaveTextContent(
        'Your browser and server are using different time zones. This may cause dates and times in Bahmni to display incorrectly. Please contact your administrator for assistance.',
      );
      // A box of its own above the card, not part of the form.
      const card = screen.getByTestId('login-card');
      expect(card).not.toContainElement(warning);
      expect(
        warning.compareDocumentPosition(card) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it('shows no warning when the offsets match', async () => {
      await renderPage();
      await waitForForm();

      expect(screen.queryByTestId('login-timezone-warning')).toBeNull();
    });

    it('does not show the warning while the session check is still running', async () => {
      (getServerTimeZoneMismatch as jest.Mock).mockResolvedValue(mismatch);
      (isSessionAuthenticated as jest.Mock).mockReturnValue(
        new Promise(() => undefined),
      );

      await renderPage();

      expect(screen.queryByTestId('login-timezone-warning')).toBeNull();
    });

    it('does not flash the warning for a user who is already logged in', async () => {
      (getServerTimeZoneMismatch as jest.Mock).mockResolvedValue(mismatch);
      (isSessionAuthenticated as jest.Mock).mockResolvedValue(true);

      await renderPage();

      expect(await screen.findByTestId('location-page')).toBeInTheDocument();
      expect(screen.queryByTestId('login-timezone-warning')).toBeNull();
    });

    it('keeps the warning visible while a login request is in flight', async () => {
      (getServerTimeZoneMismatch as jest.Mock).mockResolvedValue(mismatch);
      (login as jest.Mock).mockReturnValue(new Promise(() => undefined));
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();
      await screen.findByTestId('login-timezone-warning');

      await fillAndSubmit(user);

      expect(screen.getByTestId('login-timezone-warning')).toBeInTheDocument();
    });
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = await renderPage();
    await waitForForm();

    expect(await axe(container)).toHaveNoViolations();
  });
});
