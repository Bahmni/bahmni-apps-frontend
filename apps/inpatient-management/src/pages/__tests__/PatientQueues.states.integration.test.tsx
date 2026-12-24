import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { settleQueries } from '../../__tests__/settle';
import type { QueueExtensionMap } from '../../types/queue';
import {
  FIVE_ENTRY_MAP,
  HANDLERS,
  admittedRow,
  arrangeQueueServices,
  configCalls,
  queueTabs,
  renderQueuePage,
  requestFailure,
  selectTab,
  setLocationCookie,
  sqlCalls,
} from './queuePageFixtures';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getSqlSearchRows: jest.fn(),
  searchPatientsByAllIdentifiers: jest.fn(),
  fetchAppExtensions: jest.fn(),
  getIdentifierTypes: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useActivePractitioner: jest.fn(),
  useUserPrivilege: jest.fn(),
}));

beforeEach(() => {
  setLocationCookie('L1');
  arrangeQueueServices();
});
afterEach(() => {
  globalThis.sessionStorage.clear();
  setLocationCookie(null);
  jest.clearAllMocks();
});

const ALERT_TEST_ID = 'queue-load-error-test-id';

describe('PatientQueues wiring: states', () => {
  it('DEF-QUEUE-17, BM-QUEUE-06: when the user lacks the privilege of every queue the page says so and renders no tabs', async () => {
    const noAccess: QueueExtensionMap = Object.fromEntries(
      Object.entries(FIVE_ENTRY_MAP).map(([key, entry]) => [
        key,
        { ...entry, requiredPrivilege: 'app:other' },
      ]),
    );
    arrangeQueueServices({ config: noAccess });
    const page = renderQueuePage();

    expect(
      await screen.findByTestId('queue-none-available-test-id'),
    ).toHaveTextContent('No patient queues are available for your account');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(sqlCalls()).toHaveLength(0);
    await settleQueries(page.client);
  });

  it('BM-QUEUE-07: a failing configuration shows an error with Retry that reloads only the definitions, then the tabs', async () => {
    const state = arrangeQueueServices({ config: requestFailure() });
    const page = renderQueuePage();

    const error = await screen.findByTestId('queue-config-error-test-id');
    expect(within(error).getByRole('alert')).toHaveTextContent(
      'Could not load queue configuration.',
    );
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();

    await userEvent.click(within(error).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(configCalls()).toHaveLength(2));
    expect(
      await screen.findByTestId('queue-config-error-test-id'),
    ).toBeVisible();
    expect(sqlCalls()).toHaveLength(0);

    state.config = FIVE_ENTRY_MAP;
    await userEvent.click(
      within(screen.getByTestId('queue-config-error-test-id')).getByRole(
        'button',
        { name: 'Retry' },
      ),
    );

    expect(await queueTabs()).toHaveLength(5);
    expect(configCalls()).toHaveLength(3);
    expect(screen.queryByTestId('queue-config-error-test-id')).toBeNull();
    await settleQueries(page.client);
  });

  it('BM-QUEUE-12: without the login location no queue request is made and every lookup tab shows the failed count and the error', async () => {
    setLocationCookie(null);
    const page = renderQueuePage();

    const tabs = await queueTabs();
    await waitFor(() => {
      expect(tabs[0]).toHaveAccessibleName('To Admit Count unavailable');
      expect(tabs[3]).toHaveAccessibleName('To Discharge Count unavailable');
    });
    expect(await screen.findByTestId(ALERT_TEST_ID)).toBeVisible();
    expect(sqlCalls()).toHaveLength(0);
    await settleQueries(page.client);
  });

  it('BM-QUEUE-15, BM-QUEUE-16: one failing queue leaves the other counts, raises one alert and no notification, and Retry reloads only that queue', async () => {
    const state = arrangeQueueServices();
    state.rows[HANDLERS.admitted] = requestFailure();
    const page = renderQueuePage();
    const tabs = await queueTabs();
    await waitFor(() => {
      expect(tabs[0]).toHaveAccessibleName('To Admit 2 patients');
      expect(tabs[3]).toHaveAccessibleName('To Discharge 2 patients');
    });

    await selectTab(/^Admitted/);

    const error = await screen.findByTestId(ALERT_TEST_ID);
    expect(screen.getAllByTestId(ALERT_TEST_ID)).toHaveLength(1);
    expect(
      screen.queryByRole('region', { name: 'Notifications' }),
    ).not.toBeInTheDocument();
    await settleQueries(page.client);
    const before = Object.values(HANDLERS).map(
      (handler) => sqlCalls(handler).length,
    );

    state.rows[HANDLERS.admitted] = [admittedRow('P3')];
    await userEvent.click(within(error).getByRole('button', { name: 'Retry' }));
    await settleQueries(page.client);

    const after = Object.values(HANDLERS).map(
      (handler) => sqlCalls(handler).length,
    );
    expect(after).toEqual(
      before.map((count, index) => (index === 1 ? count + 1 : count)),
    );
  });

  it('FR-QUEUE-001: while the configuration loads the page shows the loading indicator and no tabs', async () => {
    const page = renderQueuePage();

    expect(screen.getByTestId('queue-config-loading-test-id')).toBeVisible();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();

    expect(await queueTabs()).toHaveLength(5);
    expect(screen.queryByTestId('queue-config-loading-test-id')).toBeNull();
    await settleQueries(page.client);
  });
});
