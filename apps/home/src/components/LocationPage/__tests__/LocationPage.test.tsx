import {
  getAvailableLocations,
  getCurrentUser,
  getLoginBranding,
  getProviderLoginLocations,
  getSessionLocationState,
  HOME_ROUTE_PATH,
  LOCATION_ROUTE_PATH,
  LOGIN_ROUTE_PATH,
  saveUserLocation,
  updateSessionLocation,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { MemoryRouter, Route, Routes } from 'react-router';
import { queryClientConfig } from '../../../config/tanstackQuery';
import { LocationPage } from '../LocationPage';

expect.extend(toHaveNoViolations);

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getSessionLocationState: jest.fn(),
  getLoginBranding: jest.fn(),
  getCurrentUser: jest.fn(),
  getAvailableLocations: jest.fn(),
  getProviderLoginLocations: jest.fn(),
  updateSessionLocation: jest.fn(),
  saveUserLocation: jest.fn(),
  setCookie: jest.fn(),
  dispatchAuditEvent: jest.fn(),
}));

const DEFAULT_BRANDING = {
  logo: undefined,
  helpLinkUrl: undefined,
  adminLinkUrl: undefined,
};

const CURRENT_USER = {
  uuid: 'user-uuid',
  username: 'superman',
  display: 'superman',
  person: { uuid: 'person-uuid', display: 'Clark Kent' },
};

const LOCATIONS = [
  { name: 'Admissions', display: 'Admissions', uuid: 'uuid-a' },
  { name: 'Ward B', display: 'Ward B', uuid: 'uuid-b' },
];

const renderPage = async () => {
  let view: ReturnType<typeof render> | undefined;
  await act(async () => {
    view = render(
      <QueryClientProvider client={new QueryClient(queryClientConfig)}>
        <MemoryRouter initialEntries={[LOCATION_ROUTE_PATH]}>
          <Routes>
            <Route path={LOCATION_ROUTE_PATH} element={<LocationPage />} />
            <Route
              path={LOGIN_ROUTE_PATH}
              element={<div data-testid="login-page" />}
            />
            <Route
              path={HOME_ROUTE_PATH}
              element={<div data-testid="dashboard" />}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  });
  return view as ReturnType<typeof render>;
};

const waitForForm = () => screen.findByTestId('location-form');

describe('LocationPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Element.prototype.scrollIntoView = jest.fn();
    (getSessionLocationState as jest.Mock).mockResolvedValue({
      authenticated: true,
      hasLocation: false,
    });
    (getLoginBranding as jest.Mock).mockResolvedValue(DEFAULT_BRANDING);
    (getCurrentUser as jest.Mock).mockResolvedValue(CURRENT_USER);
    (getAvailableLocations as jest.Mock).mockResolvedValue(LOCATIONS);
    (getProviderLoginLocations as jest.Mock).mockResolvedValue([]);
    (updateSessionLocation as jest.Mock).mockResolvedValue(undefined);
    (saveUserLocation as jest.Mock).mockResolvedValue(undefined);
  });

  describe('session gate', () => {
    it('shows a status spinner and no form until the gate check resolves', async () => {
      let resolveGate: (value: unknown) => void = () => undefined;
      (getSessionLocationState as jest.Mock).mockReturnValue(
        new Promise((resolve) => {
          resolveGate = resolve;
        }),
      );

      await renderPage();

      expect(screen.getByTestId('location-gate-spinner')).toHaveAttribute(
        'role',
        'status',
      );
      expect(screen.queryByTestId('location-form')).toBeNull();
      expect(screen.getByTestId('location-card')).toHaveAttribute(
        'aria-busy',
        'true',
      );

      await act(async () =>
        resolveGate({ authenticated: true, hasLocation: false }),
      );
      expect(await waitForForm()).toBeInTheDocument();
    });

    it('redirects an unauthenticated visitor to /login', async () => {
      (getSessionLocationState as jest.Mock).mockResolvedValue({
        authenticated: false,
        hasLocation: false,
      });

      await renderPage();

      expect(await screen.findByTestId('login-page')).toBeInTheDocument();
      expect(screen.queryByTestId('location-form')).toBeNull();
    });

    it('redirects to Home when the session already has a location', async () => {
      (getSessionLocationState as jest.Mock).mockResolvedValue({
        authenticated: true,
        hasLocation: true,
      });

      await renderPage();

      expect(await screen.findByTestId('dashboard')).toBeInTheDocument();
      expect(screen.queryByTestId('location-form')).toBeNull();
    });

    it('keeps the header and footer visible while checking', async () => {
      (getSessionLocationState as jest.Mock).mockReturnValue(
        new Promise(() => undefined),
      );

      await renderPage();

      expect(screen.getByRole('banner')).toBeInTheDocument();
      expect(screen.getByRole('contentinfo')).toBeInTheDocument();
      expect(screen.getByTestId('location-help')).toBeInTheDocument();
    });
  });

  describe('once on the page', () => {
    it('greets the user with their display name', async () => {
      await renderPage();
      await waitForForm();

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        'Welcome Clark Kent',
      );
    });

    it('always renders the help line below the card', async () => {
      await renderPage();
      await waitForForm();

      expect(screen.getByTestId('location-help')).toHaveTextContent(
        "Don't see your location? Contact your administrator.",
      );
    });
  });

  describe('selecting and continuing', () => {
    it('persists the location in order and lands on Home', async () => {
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      await user.click(screen.getByRole('combobox', { name: 'Location' }));
      await user.click(screen.getByText('Ward B'));
      await user.click(screen.getByRole('button', { name: 'Continue' }));

      expect(await screen.findByTestId('dashboard')).toBeInTheDocument();
      expect(updateSessionLocation).toHaveBeenCalledWith('uuid-b');
      expect(saveUserLocation).toHaveBeenCalledWith('user-uuid', LOCATIONS[1]);
    });

    it('keeps the selection and shows a retry error when saving the location fails', async () => {
      (updateSessionLocation as jest.Mock).mockRejectedValue(
        new Error('Network Error'),
      );
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      await user.click(screen.getByRole('combobox', { name: 'Location' }));
      await user.click(screen.getByText('Admissions'));
      await user.click(screen.getByRole('button', { name: 'Continue' }));

      expect(
        await screen.findByTestId('location-select-error'),
      ).toBeInTheDocument();
      expect(screen.queryByTestId('dashboard')).toBeNull();
      expect(
        screen.getByRole('combobox', { name: 'Location' }),
      ).toHaveTextContent('Admissions');
    });
  });

  describe('location list failure', () => {
    it('shows an error with retry, and loads the list on retry', async () => {
      (getAvailableLocations as jest.Mock)
        .mockRejectedValueOnce(new Error('Network Error'))
        .mockResolvedValueOnce(LOCATIONS);
      const user = userEvent.setup();
      await renderPage();
      await waitForForm();

      expect(screen.getByTestId('location-list-error')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();

      await user.click(screen.getByRole('button', { name: 'Retry' }));

      expect(
        await screen.findByRole('combobox', { name: 'Location' }),
      ).toBeInTheDocument();
    });
  });

  describe('no locations available', () => {
    it('shows a clear empty state without crashing', async () => {
      (getAvailableLocations as jest.Mock).mockResolvedValue([]);

      await renderPage();
      await waitForForm();

      expect(
        screen.getByText('No locations are available for your account.'),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    });
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = await renderPage();
    await waitForForm();

    expect(await axe(container)).toHaveNoViolations();
  });
});
