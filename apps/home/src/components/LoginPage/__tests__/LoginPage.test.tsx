import {
  changeAppLanguage,
  getAvailableLocales,
  getLoginBranding,
  getServerTimeZoneMismatch,
  isSessionAuthenticated,
  login,
  LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
  saveUserDefaultLocale,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from 'i18next';
import { axe, toHaveNoViolations } from 'jest-axe';
import { MemoryRouter, Route, Routes } from 'react-router';
import { queryClientConfig } from '../../../config/tanstackQuery';
import { LoginPage } from '../LoginPage';

expect.extend(toHaveNoViolations);

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  login: jest.fn(),
  saveUserDefaultLocale: jest.fn(),
  changeAppLanguage: jest.fn(),
  getAvailableLocales: jest.fn(),
  isSessionAuthenticated: jest.fn(),
  getLoginBranding: jest.fn(),
  getServerTimeZoneMismatch: jest.fn(),
}));

const DEFAULT_BRANDING = {
  logo: undefined,
  backgroundImage: undefined,
  helpLinkUrl: undefined,
  adminLinkUrl: undefined,
};

// Rendered inside act so the page's mount-time lookups settle before the test
// starts asserting.
const renderPage = async (queryClient = new QueryClient(queryClientConfig)) => {
  let view: ReturnType<typeof render> | undefined;
  await act(async () => {
    view = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<div data-testid="dashboard" />} />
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
    (getAvailableLocales as jest.Mock).mockResolvedValue([
      { code: 'en', nativeName: 'English' },
      { code: 'fr', nativeName: 'Français' },
    ]);
    (changeAppLanguage as jest.Mock).mockResolvedValue(undefined);
    (login as jest.Mock).mockResolvedValue({ authenticated: true });
    (saveUserDefaultLocale as jest.Mock).mockResolvedValue(undefined);
  });

  afterEach(async () => {
    await act(async () => {
      await i18n.changeLanguage('en');
    });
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

    it('redirects to the dashboard when the user is already logged in', async () => {
      (isSessionAuthenticated as jest.Mock).mockResolvedValue(true);

      await renderPage();

      expect(await screen.findByTestId('dashboard')).toBeInTheDocument();
      expect(screen.queryByTestId('login-form')).toBeNull();
    });
  });

  describe('logging in', () => {
    it('sends the credentials and goes to the dashboard on success', async () => {
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      await fillAndSubmit(user);

      expect(login).toHaveBeenCalledWith({
        username: 'superman',
        password: 'Admin123',
      });
      expect(await screen.findByTestId('dashboard')).toBeInTheDocument();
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
      await screen.findByTestId('dashboard');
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
      expect(screen.queryByTestId('dashboard')).toBeNull();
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
      expect(screen.queryByTestId('dashboard')).toBeNull();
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

      expect(await screen.findByTestId('dashboard')).toBeInTheDocument();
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

  describe('background image', () => {
    const BACKGROUND =
      '/bahmni_config/openmrs/apps/home/v2/login-background.jpg';
    const backgroundImage = () => screen.getByTestId('login-background-image');

    it('shows no background image or overlay when none is configured', async () => {
      await renderPage();
      await waitForForm();

      expect(screen.queryByTestId('login-background-image')).toBeNull();
      expect(screen.getByRole('main').className).not.toMatch(
        /mainWithBackground/,
      );
    });

    it('shows the configured image behind the content as a decorative element', async () => {
      (getLoginBranding as jest.Mock).mockResolvedValue({
        ...DEFAULT_BRANDING,
        backgroundImage: BACKGROUND,
      });
      await renderPage();
      await waitForForm();

      await waitFor(() =>
        expect(backgroundImage()).toHaveAttribute('src', BACKGROUND),
      );
      expect(backgroundImage()).toHaveAttribute('alt', '');
      expect(backgroundImage()).toHaveAttribute('aria-hidden', 'true');
      expect(screen.getByRole('main')).toContainElement(backgroundImage());
      expect(screen.getByRole('main').className).toMatch(/mainWithBackground/);
      expect(screen.getByTestId('login-card')).toBeInTheDocument();
    });

    it('falls back to the plain background when the image fails to load', async () => {
      (getLoginBranding as jest.Mock).mockResolvedValue({
        ...DEFAULT_BRANDING,
        backgroundImage: BACKGROUND,
      });
      await renderPage();
      await waitForForm();
      await waitFor(() => expect(backgroundImage()).toBeInTheDocument());

      fireEvent.error(backgroundImage());

      expect(screen.queryByTestId('login-background-image')).toBeNull();
      expect(screen.getByRole('main').className).not.toMatch(
        /mainWithBackground/,
      );
      expect(screen.getByTestId('login-card')).toBeInTheDocument();
    });

    it('tries a new image URL after an earlier one failed to load', async () => {
      const OTHER = '/bahmni_config/openmrs/apps/home/v2/other-background.jpg';
      (getLoginBranding as jest.Mock).mockResolvedValue({
        ...DEFAULT_BRANDING,
        backgroundImage: BACKGROUND,
      });
      const queryClient = new QueryClient(queryClientConfig);
      await renderPage(queryClient);
      await waitForForm();
      await waitFor(() => expect(backgroundImage()).toBeInTheDocument());
      fireEvent.error(backgroundImage());
      expect(screen.queryByTestId('login-background-image')).toBeNull();

      (getLoginBranding as jest.Mock).mockResolvedValue({
        ...DEFAULT_BRANDING,
        backgroundImage: OTHER,
      });
      await act(async () => {
        await queryClient.invalidateQueries({
          queryKey: ['login', 'branding'],
        });
      });

      await waitFor(() =>
        expect(backgroundImage()).toHaveAttribute('src', OTHER),
      );
    });

    it('does not retry an image URL that failed to load when branding is refetched', async () => {
      (getLoginBranding as jest.Mock).mockResolvedValue({
        ...DEFAULT_BRANDING,
        backgroundImage: BACKGROUND,
      });
      const queryClient = new QueryClient(queryClientConfig);
      await renderPage(queryClient);
      await waitForForm();
      await waitFor(() => expect(backgroundImage()).toBeInTheDocument());
      fireEvent.error(backgroundImage());
      expect(screen.queryByTestId('login-background-image')).toBeNull();

      await act(async () => {
        await queryClient.invalidateQueries({
          queryKey: ['login', 'branding'],
        });
      });

      expect(getLoginBranding).toHaveBeenCalledTimes(2);
      expect(screen.queryByTestId('login-background-image')).toBeNull();
    });
  });

  describe('language selector', () => {
    it('offers the available languages in the header', async () => {
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      const dropdown = await screen.findByRole('combobox', {
        name: 'Language',
      });
      expect(screen.getByRole('banner')).toContainElement(dropdown);
      await user.click(dropdown);
      expect(
        screen.getAllByRole('option').map((option) => option.textContent),
      ).toEqual(['English', 'Français']);
    });

    it('saves the language picked on the page as the user default locale after login', async () => {
      (changeAppLanguage as jest.Mock).mockImplementation((code: string) =>
        i18n.changeLanguage(code),
      );
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      await user.click(
        await screen.findByRole('combobox', { name: 'Language' }),
      );
      await user.click(screen.getByRole('option', { name: 'Français' }));
      await fillAndSubmit(user);

      expect(await screen.findByTestId('dashboard')).toBeInTheDocument();
      expect(saveUserDefaultLocale).toHaveBeenCalledWith('fr');
    });

    it('still renders the page when the locale lookup falls back to English', async () => {
      (getAvailableLocales as jest.Mock).mockResolvedValue([
        { code: 'en', nativeName: 'English' },
      ]);

      await renderPage();

      expect(await waitForForm()).toBeInTheDocument();
      expect(
        await screen.findByRole('combobox', { name: 'Language' }),
      ).toHaveTextContent('English');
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

      expect(await screen.findByTestId('dashboard')).toBeInTheDocument();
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
