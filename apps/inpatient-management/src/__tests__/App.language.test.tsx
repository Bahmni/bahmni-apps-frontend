import { getConfig, initAppI18n } from '@bahmni/services';
import { useActivePractitioner, useUserPrivilege } from '@bahmni/widgets';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import i18n from 'i18next';
import { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import esTranslations from '../../public/locales/locale_es.json';
import App from '../App';
import { BAHMNI_INPATIENT_MANAGEMENT_NAMESPACE } from '../constants/app';
import { flushUpdates } from './settle';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  initAppI18n: jest.fn().mockResolvedValue(undefined),
  getConfig: jest.fn().mockResolvedValue({ config: {} }),
  // The queue page reads its extension.json through this client: settle it here so no real request leaves the test.
  fetchAppExtensions: jest.fn().mockResolvedValue({}),
  get: jest.fn(),
}));

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  UserPrivilegeProvider: ({ children }: { children: ReactNode }) => children,
  ActivePractitionerProvider: ({ children }: { children: ReactNode }) =>
    children,
  UserActionProvider: ({ children }: { children: ReactNode }) => children,
  UserGlobalAction: () => <div data-testid="user-global-action-test-id" />,
  useUserPrivilege: jest.fn(),
  useActivePractitioner: jest.fn(),
}));

// The app keeps one module-level QueryClient: without retries and cache the tests stay independent.
jest.mock('../config/tanstackQuery', () => ({
  queryClientConfig: {
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: 0 },
    },
  },
}));

jest.mock('@tanstack/react-query-devtools', () => ({
  ReactQueryDevtools: () => null,
}));

// The distro mounts the app at /inpatient-management/* (distro/src/app/app.tsx); the tests mount it the same way.
const MOUNT = '/inpatient-management';

const renderApp = (entry = '/') =>
  render(
    <MemoryRouter initialEntries={[`${MOUNT}${entry === '/' ? '' : entry}`]}>
      <Routes>
        <Route path={`${MOUNT}/*`} element={<App />} />
      </Routes>
    </MemoryRouter>,
  );

const privileges = (names: string[] | null, error: Error | null = null) =>
  (useUserPrivilege as jest.Mock).mockReturnValue({
    userPrivileges:
      names === null ? null : names.map((name) => ({ uuid: name, name })),
    isLoading: false,
    error,
    setUserPrivileges: jest.fn(),
    setIsLoading: jest.fn(),
    setError: jest.fn(),
  });

const practitioner = (error: Error | null = null) =>
  (useActivePractitioner as jest.Mock).mockReturnValue({
    practitioner: error ? null : { uuid: 'prov-1' },
    user: null,
    loading: false,
    error,
    refetch: jest.fn(),
  });

describe('App language and title', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (initAppI18n as jest.Mock).mockResolvedValue(undefined);
    (getConfig as jest.Mock).mockResolvedValue({ config: {} });
    privileges(['app:adt']);
    practitioner();
  });

  const originalTitle = document.title;

  beforeAll(() => {
    i18n.addResourceBundle(
      'es',
      BAHMNI_INPATIENT_MANAGEMENT_NAMESPACE,
      esTranslations,
      true,
      true,
    );
  });

  afterEach(async () => {
    // The tree is still mounted here: let its pending updates land, and switch the language, inside `act`.
    await flushUpdates();
    await act(async () => {
      await i18n.changeLanguage('en');
    });
    document.title = originalTitle;
  });

  const spanish = (key: keyof typeof esTranslations, config?: string) =>
    esTranslations[key].replace('{{config}}', config ?? '');

  it('DEF-SHELL-06, BM-SHELL-22, BM-SHELL-41: in es the rail, tabs, breadcrumbs, h1 and side navigation name are Spanish with no raw key in the DOM', async () => {
    await i18n.changeLanguage('es');
    (getConfig as jest.Mock).mockResolvedValue({
      config: { enableIPDFeature: true },
    });

    renderApp('/');

    await screen.findByTestId('sidenav-item-ipd-care');
    expect(screen.getByTestId('sidenav-item-ipd-care')).toHaveTextContent(
      spanish('INPATIENT_SHELL_RAIL_IPD_CARE'),
    );
    expect(
      screen.getByTestId('sidenav-item-ward-management'),
    ).toHaveTextContent(spanish('INPATIENT_SHELL_RAIL_WARD_MANAGEMENT'));
    expect(
      screen.getByRole('tab', {
        name: spanish('INPATIENT_SHELL_TAB_PATIENT_QUEUES'),
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('tab', { name: spanish('BED_MANAGEMENT_KEY') }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', {
        name: spanish('INPATIENT_SHELL_BREADCRUMB_HOME'),
      }),
    ).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      spanish('INPATIENT_SHELL_RAIL_WARD_MANAGEMENT'),
    );
    expect(
      screen.getByText(spanish('INPATIENT_SHELL_BREADCRUMB_APP')),
    ).toBeVisible();
    expect(screen.getByRole('tablist')).toHaveAttribute(
      'aria-label',
      spanish('INPATIENT_SHELL_TABS_ARIA'),
    );
    expect(screen.getByTestId('side-nav')).toHaveAttribute(
      'aria-label',
      'Navegación principal',
    );
    expect(document.body.textContent).not.toMatch(/INPATIENT_[A-Z_]+/);
    expect(document.body.textContent).not.toMatch(/\b[A-Z_]+_KEY\b/);
  });

  it('BM-SHELL-34: in es the denied, check-failed, no-provider and config-error states render Spanish text and no raw key', async () => {
    await i18n.changeLanguage('es');

    privileges(['app:registration']);
    const denied = renderApp('/');
    expect(
      await within(denied.container).findByTestId(
        'inpatient-access-denied-test-id',
      ),
    ).toHaveTextContent(spanish('INPATIENT_SHELL_ACCESS_DENIED_TITLE'));
    expect(
      screen.getByTestId('inpatient-access-denied-test-id'),
    ).toHaveTextContent(spanish('INPATIENT_SHELL_ACCESS_DENIED_MESSAGE'));
    denied.unmount();

    privileges(null, new Error('fetch failed'));
    const failed = renderApp('/');
    expect(
      await screen.findByTestId('inpatient-privilege-check-failed-test-id'),
    ).toHaveTextContent(
      spanish('INPATIENT_SHELL_PRIVILEGE_CHECK_FAILED_MESSAGE'),
    );
    expect(
      screen.getByTestId('inpatient-privilege-check-failed-test-id'),
    ).toHaveTextContent(
      spanish('INPATIENT_SHELL_PRIVILEGE_CHECK_FAILED_TITLE'),
    );
    failed.unmount();

    privileges(['app:adt']);
    practitioner(new Error('ERROR_FETCHING_PRACTITIONERS_DETAILS'));
    const noProvider = renderApp('/');
    const panel = await screen.findByTestId('inpatient-no-provider-test-id');
    expect(panel).toHaveTextContent(
      spanish('INPATIENT_SHELL_NO_PROVIDER_TITLE'),
    );
    expect(panel).toHaveTextContent(
      spanish('YOU_HAVE_NOT_BEEN_SETUP_PROVIDER'),
    );
    noProvider.unmount();

    practitioner();
    (getConfig as jest.Mock).mockRejectedValue(
      new Error('CONFIG_ERROR_NOT_FOUND'),
    );
    renderApp('/');
    const configError = await screen.findByTestId(
      'inpatient-config-error-test-id',
    );
    expect(configError).toHaveTextContent(
      spanish('ERROR_CONFIG_TITLE', 'Inpatient Management Config'),
    );
    expect(configError).toHaveTextContent(
      spanish('ERROR_CONFIG_GENERIC_MESSAGE', 'Inpatient Management Config'),
    );
    expect(configError.textContent).not.toMatch(/[A-Z]+_[A-Z_]+/);
  });

  it('DEF-SHELL-08, BM-SHELL-24: the document title is Inpatient Management (es: Gestión de hospitalización) while mounted and restored on unmount', async () => {
    document.title = 'IPD';
    const first = renderApp('/');
    await waitFor(() => expect(document.title).toBe('Inpatient Management'));
    first.unmount();
    expect(document.title).toBe('IPD');

    await i18n.changeLanguage('es');
    const second = renderApp('/');
    await waitFor(() =>
      expect(document.title).toBe(spanish('INPATIENT_SHELL_BREADCRUMB_APP')),
    );
    second.unmount();
    expect(document.title).toBe('IPD');
  });
});
