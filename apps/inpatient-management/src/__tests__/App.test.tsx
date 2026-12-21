import {
  get,
  getConfig,
  getUserLoginLocation,
  getVisitLocationUUID,
  initAppI18n,
} from '@bahmni/services';
import { useActivePractitioner, useUserPrivilege } from '@bahmni/widgets';
import { render, screen } from '@testing-library/react';
import { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import App from '../App';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  initAppI18n: jest.fn().mockResolvedValue(undefined),
  getConfig: jest.fn().mockResolvedValue({ config: {} }),
  // The queue page reads its extension.json through this client: settle it here so no real request leaves the test.
  fetchAppExtensions: jest.fn().mockResolvedValue({}),
  getVisitLocationUUID: jest.fn(),
  getUserLoginLocation: jest.fn(),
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

describe('App', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (initAppI18n as jest.Mock).mockResolvedValue(undefined);
    (getConfig as jest.Mock).mockResolvedValue({ config: {} });
    privileges(['app:adt']);
    practitioner();
  });

  it('DEF-SHELL-09, BM-SHELL-43: when initAppI18n rejects the app still renders, in English', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const failure = new Error('i18n failed');
    (initAppI18n as jest.Mock).mockRejectedValueOnce(failure);

    renderApp('/');

    expect(
      await screen.findByRole('tab', { name: 'Patient Queues' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('inpatient-queues-page-test-id')).toBeVisible();
    // The failure is swallowed: nothing about it is written to the error console (admin logs it).
    expect(errorSpy.mock.calls.flat().map(String).join(' ')).not.toMatch(
      /i18n|initiali[sz]/i,
    );
    errorSpy.mockRestore();
  });

  it.each([
    [
      'BM-SHELL-13: a user without app:adt',
      () => privileges(['app:registration']),
      'inpatient-access-denied-test-id',
    ],
    [
      'BM-SHELL-35: a user without an active provider',
      () => practitioner(new Error('ERROR_FETCHING_PRACTITIONERS_DETAILS')),
      'inpatient-no-provider-test-id',
    ],
    [
      'BM-SHELL-36: a practitioner that is still loading',
      () =>
        (useActivePractitioner as jest.Mock).mockReturnValue({
          practitioner: null,
          user: null,
          loading: true,
          error: null,
          refetch: jest.fn(),
        }),
      'inpatient-practitioner-guard-loading-test-id',
    ],
  ])(
    'FR-SHELL-019, %s triggers no config request and renders no routes',
    async (_label, arrange, expectedTestId) => {
      arrange();

      renderApp('/');

      expect(await screen.findByTestId(expectedTestId)).toBeInTheDocument();
      expect(screen.queryByTestId('inpatient-queues-page-test-id')).toBeNull();
      expect(getConfig).not.toHaveBeenCalled();
    },
  );

  it('DEF-SHELL-03, BM-SHELL-40: for an authorised user the routes render as soon as the config resolves, without waiting for visit-location or encounter-config data', async () => {
    renderApp('/');

    expect(
      await screen.findByTestId('inpatient-queues-page-test-id'),
    ).toBeInTheDocument();
    expect(getVisitLocationUUID).not.toHaveBeenCalled();
    expect(getUserLoginLocation).not.toHaveBeenCalled();
    const urls = (get as jest.Mock).mock.calls.map((call) => String(call[0]));
    expect(
      urls.filter((url) => /visitLocation|bahmniencounter/.test(url)),
    ).toEqual([]);
  });
});
