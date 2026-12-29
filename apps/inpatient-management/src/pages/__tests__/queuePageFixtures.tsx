import {
  fetchAppExtensions,
  getIdentifierTypes,
  getSqlSearchRows,
  searchPatientsByAllIdentifiers,
} from '@bahmni/services';
import {
  NotificationProvider,
  useActivePractitioner,
  useUserPrivilege,
} from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Mock as JestMock } from 'jest-mock';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  type NavigateFunction,
} from 'react-router';
import { QUEUE_CONFIG_APP_NAME } from '../../constants/queue';
import { INPATIENT_ROUTES } from '../../constants/routes';
import { SHIPPED_EXTENSION_MAP } from '../../domain/__tests__/shippedExtension';
import { InpatientDataError } from '../../domain/errors';
import { toAppPath } from '../../domain/navigation';
import type { QueueExtensionMap } from '../../types/queue';
import { QueuesPage } from '../QueuesPage';
import { ConfigProvider, inpatientConfig } from './bedPageFixtures';

/** A module mock whose answers each test arranges (the `jest` namespace is not available to the lib typecheck). */
type Mock = JestMock<(...args: never[]) => unknown>;
const asMock = (fn: unknown): Mock => fn as Mock;

// The page test files mock `@bahmni/services` (`getSqlSearchRows`, `searchPatientsByAllIdentifiers`,
// `fetchAppExtensions`, `getIdentifierTypes`) and `@bahmni/widgets` (`useActivePractitioner`, `useUserPrivilege`);
// this helper only arranges their answers. The request URLs belong to the package clients and are tested there.
const mockGetSqlSearchRows = asMock(getSqlSearchRows);
const mockSearchPatients = asMock(searchPatientsByAllIdentifiers);
const mockFetchAppExtensions = asMock(fetchAppExtensions);
const mockGetIdentifierTypes = asMock(getIdentifierTypes);
const mockPrivileges = asMock(useUserPrivilege);
const mockPractitioner = asMock(useActivePractitioner);

/** The app whose `extension.json` the page reads. */
export const EXTENSION_APP = QUEUE_CONFIG_APP_NAME;

export const QUEUES_URL = toAppPath(INPATIENT_ROUTES.queues);
export const PATIENT_ROUTE_TEST_ID = 'patient-route-test-id';

const QUEUE_PREFIX = 'bahmni.adt.patients.search';
export const QUEUE_IDS = {
  toAdmit: `${QUEUE_PREFIX}.patientsToAdmit`,
  admitted: `${QUEUE_PREFIX}.patientsAdmitted`,
  toTransfer: `${QUEUE_PREFIX}.patientsToTransfer`,
  toDischarge: `${QUEUE_PREFIX}.patientsToDischarge`,
  all: `${QUEUE_PREFIX}.allPatients`,
};
export const HANDLERS = {
  toAdmit: 'emrapi.sqlSearch.patientsToAdmit',
  admitted: 'emrapi.sqlSearch.admittedPatients',
  toTransfer: 'emrapi.sqlSearch.patientsToTransfer',
  toDischarge: 'emrapi.sqlSearch.patientsToDischarge',
};

/** The five entries of the shipped `ipd/extension.json`. */
export const FIVE_ENTRY_MAP: QueueExtensionMap = SHIPPED_EXTENSION_MAP;

/** The four entries of a configuration older than 2026-11-11: no To Transfer (conflict C-1). */
export const FOUR_ENTRY_MAP: QueueExtensionMap = Object.fromEntries(
  Object.entries(SHIPPED_EXTENSION_MAP).filter(
    ([, entry]) => entry.id !== QUEUE_IDS.toTransfer,
  ),
);

/** A raw SQL row; the columns of the To Admit handler (no `hasBeenAdmitted`). */
export const queueRow = (
  uuid: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  uuid,
  name: `Name ${uuid}`,
  identifier: `ID-${uuid}`,
  activeVisitUuid: '',
  ...overrides,
});

/** A raw row of Admitted / To Transfer / To Discharge: the SQL returns the string `'true'`. */
export const admittedRow = (
  uuid: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> =>
  queueRow(uuid, {
    hasBeenAdmitted: 'true',
    activeVisitUuid: `V-${uuid}`,
    ...overrides,
  });

/** A failure of a queue request. It is not retried (002 never retries a derived failure), so request counts are exact. */
export const requestFailure = () => new InpatientDataError('server');

type Answer<T> = T | Error;

export interface QueueServicesState {
  /** `extension.json` answer; an `Error` makes the load fail. */
  config: Answer<QueueExtensionMap>;
  /** Rows per search handler; an `Error` makes that queue fail. Mutate to change the answer of the next request. */
  rows: Record<string, Answer<Array<Record<string, unknown>>>>;
  /** Rows of the lucene "All" search; an `Error` makes it fail. */
  searchResults: Answer<Array<Record<string, unknown>>>;
  /** Answer of `getIdentifierTypes()`; an `Error` makes it fail. */
  identifierTypes: Answer<Array<{ name: string; primary?: boolean }>>;
  privileges: string[];
}

const resolveAnswer = <T,>(answer: Answer<T>): Promise<T> =>
  answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);

type Params = Record<string, string | number | boolean | undefined>;
/** A call of `getSqlSearchRows(handler, params)`. */
type Call = [string | undefined, Params?];
const calls = (): Call[] =>
  mockGetSqlSearchRows.mock.calls as unknown as Call[];

/** Default answers of the mocked services: the shipped config, a few rows per lookup queue, a user with `app:adt`. */
export const arrangeQueueServices = (
  overrides: Partial<QueueServicesState> = {},
): QueueServicesState => {
  const state: QueueServicesState = {
    config: FIVE_ENTRY_MAP,
    rows: {
      [HANDLERS.toAdmit]: [queueRow('P1'), queueRow('P2')],
      [HANDLERS.admitted]: [admittedRow('P3')],
      [HANDLERS.toTransfer]: [],
      [HANDLERS.toDischarge]: [admittedRow('P4'), admittedRow('P5')],
    },
    searchResults: [],
    identifierTypes: [
      { name: 'Patient Identifier', primary: false },
      { name: 'Bahmni Id', primary: true },
    ],
    privileges: ['app:adt'],
    ...overrides,
  };

  // The page reads one config file, `ipd/extension.json` (`configCalls` records the app names asked for).
  mockFetchAppExtensions.mockImplementation((() =>
    resolveAnswer(state.config)) as never);
  mockGetSqlSearchRows.mockImplementation(((handler: string | undefined) =>
    resolveAnswer(state.rows[String(handler)] ?? [])) as never);
  mockSearchPatients.mockImplementation((() =>
    resolveAnswer(state.searchResults)) as never);
  mockGetIdentifierTypes.mockImplementation((() =>
    resolveAnswer(state.identifierTypes)) as never);
  mockPrivileges.mockReturnValue({
    userPrivileges: state.privileges.map((name) => ({ uuid: name, name })),
  } as never);
  mockPractitioner.mockReturnValue({ practitioner: { uuid: 'PR1' } } as never);
  return state;
};

/** Requests of the SQL queue handler (all handlers when none is given). */
export const sqlCalls = (handler?: string): Call[] =>
  calls().filter(([calledHandler]) => !handler || calledHandler === handler);

export const configCalls = (): unknown[] =>
  mockFetchAppExtensions.mock.calls.filter(
    ([appName]) => (appName as unknown as string) === EXTENSION_APP,
  );

/** Every target the page asks the clients for: the SQL handlers and the app whose config file is read. */
export const requestedTargets = (): string[] => [
  ...calls().map(([handler]) => String(handler)),
  ...mockFetchAppExtensions.mock.calls.map(
    ([appName]) => appName as unknown as string,
  ),
];

const LOCATION_COOKIE = 'bahmni.user.location';

/** Sets (or, with `null`, clears) the login location cookie the queue requests need. */
export const setLocationCookie = (uuid: string | null) => {
  const value = uuid
    ? encodeURIComponent(JSON.stringify({ name: 'Ward', uuid }))
    : '';
  document.cookie = uuid
    ? `${LOCATION_COOKIE}=${value}; path=/`
    : `${LOCATION_COOKIE}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
};

export interface QueuePageProbe {
  url: string;
  navigate: NavigateFunction;
}

/** Renders the Patient Queues route (and a marker patient route) with every provider the page needs. */
export const renderQueuePage = () => {
  const probe = {} as QueuePageProbe;
  const LocationProbe = () => {
    const { pathname, search } = useLocation();
    probe.url = `${pathname}${search}`;
    probe.navigate = useNavigate();
    return null;
  };
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0 } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <NotificationProvider>
        <ConfigProvider config={inpatientConfig()}>
          <MemoryRouter initialEntries={[QUEUES_URL]}>
            <Routes>
              <Route path={QUEUES_URL} element={<QueuesPage />} />
              <Route
                path={toAppPath(INPATIENT_ROUTES.bedByPatient)}
                element={<div data-testid={PATIENT_ROUTE_TEST_ID} />}
              />
            </Routes>
            <LocationProbe />
          </MemoryRouter>
        </ConfigProvider>
      </NotificationProvider>
    </QueryClientProvider>,
  );
  return Object.assign(probe, {
    unmount: view.unmount,
    client,
    container: view.container,
  });
};

/** The tabs of the queue tab list, once it is rendered. */
export const queueTabs = async (): Promise<HTMLElement[]> =>
  within(
    await screen.findByRole('tablist', { name: 'Patient queues' }),
  ).getAllByRole('tab');

/** Clicks the queue tab whose text matches `name`. */
export const selectTab = async (name: RegExp): Promise<void> => {
  const tablist = await screen.findByRole('tablist', {
    name: 'Patient queues',
  });
  await userEvent.click(within(tablist).getByRole('tab', { name }));
};
