import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { settleQueries } from '../../__tests__/settle';
import type { QueueExtensionMap } from '../../types/queue';
import {
  FIVE_ENTRY_MAP,
  FOUR_ENTRY_MAP,
  HANDLERS,
  admittedRow,
  arrangeQueueServices,
  queueTabs,
  renderQueuePage,
  requestedTargets,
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
  // The last selected queue is remembered in sessionStorage; every test starts without one.
  globalThis.sessionStorage.clear();
  setLocationCookie(null);
  jest.clearAllMocks();
});

describe('PatientQueues wiring: tabs and counts', () => {
  it('BM-QUEUE-01: the shipped five queues render as tabs in config order and To Admit is selected', async () => {
    const page = renderQueuePage();

    const tabs = await queueTabs();
    expect(tabs).toHaveLength(5);
    // The tab's text (and so its accessible name) starts with the queue label and continues with its live count.
    ['To Admit', 'Admitted', 'To Transfer', 'To Discharge', 'All'].forEach(
      (label, index) => {
        expect((tabs[index].textContent ?? '').startsWith(label)).toBe(true);
      },
    );
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    await settleQueries(page.client);
  });

  it('BM-QUEUE-02: a four-queue configuration renders four tabs and no To Transfer', async () => {
    arrangeQueueServices({ config: FOUR_ENTRY_MAP });
    const page = renderQueuePage();

    expect(await queueTabs()).toHaveLength(4);
    expect(screen.queryByText('To Transfer')).not.toBeInTheDocument();
    await settleQueries(page.client);
  });

  it('BM-QUEUE-11: each lookup queue is requested once with the location and provider, and the All queue never', async () => {
    const page = renderQueuePage();

    const tabs = await queueTabs();
    await waitFor(() => expect(sqlCalls()).toHaveLength(4));
    expect(tabs[4]).toHaveAccessibleName('All');
    Object.values(HANDLERS).forEach((handler) => {
      expect(sqlCalls(handler)).toHaveLength(1);
      expect(sqlCalls(handler)[0][1]).toMatchObject({
        location_uuid: 'L1',
        provider_uuid: 'PR1',
      });
    });
    await settleQueries(page.client);
  });

  it('BM-QUEUE-14: additionalParams of a queue is sent on that queue request only', async () => {
    const admittedKey = 'bahmniAdtPatientsSearchPatientsAdmitted';
    const config: QueueExtensionMap = {
      ...FIVE_ENTRY_MAP,
      [admittedKey]: {
        ...FIVE_ENTRY_MAP[admittedKey],
        extensionParams: {
          ...FIVE_ENTRY_MAP[admittedKey].extensionParams,
          additionalParams: '{"tags": ["x"]}',
        },
      },
    };
    arrangeQueueServices({ config });
    const page = renderQueuePage();

    await queueTabs();
    await waitFor(() => expect(sqlCalls()).toHaveLength(4));
    expect(sqlCalls(HANDLERS.admitted)[0][1]?.additionalParams).toBe(
      '{"tags": ["x"]}',
    );
    [HANDLERS.toAdmit, HANDLERS.toTransfer, HANDLERS.toDischarge].forEach(
      (handler) =>
        expect(sqlCalls(handler)[0][1]).not.toHaveProperty('additionalParams'),
    );
    await settleQueries(page.client);
  });

  it('BM-QUEUE-47: no request of the page, REST call or config file, names a ServiceRequest or an ipd module endpoint', async () => {
    const page = renderQueuePage();

    await queueTabs();
    await settleQueries(page.client);
    // The config file and the SQL handlers the page asks the package clients for; the URLs of those clients are
    // fixed in the package tests (sqlSearchService, moduleService).
    expect(requestedTargets().length).toBeGreaterThan(4);
    requestedTargets().forEach((target) =>
      expect(target).not.toMatch(/ServiceRequest|\/rest\/v1\/ipd\//),
    );
  });
});

describe('PatientQueues wiring: rows', () => {
  const SCOPE_NOTE =
    'Lists patients of your whole visit location, not only one ward.';

  it('BM-QUEUE-45, BM-QUEUE-53: a patient returned by two queues shows in both tabs, and a row of another ward is shown as returned', async () => {
    arrangeQueueServices({
      rows: {
        [HANDLERS.admitted]: [
          admittedRow('P7', { name: 'Shared Patient' }),
          admittedRow('P8', { name: 'Other Ward Patient', ward: 'Elsewhere' }),
        ],
        [HANDLERS.toDischarge]: [admittedRow('P7', { name: 'Shared Patient' })],
      },
    });
    const page = renderQueuePage();

    await selectTab(/^Admitted/);
    expect(
      await screen.findByRole('button', { name: /^Shared Patient/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^Other Ward Patient/ }),
    ).toBeInTheDocument();

    await selectTab(/^To Discharge/);
    expect(
      await screen.findByRole('button', { name: /^Shared Patient/ }),
    ).toBeInTheDocument();
    await settleQueries(page.client);
  });

  it('DEF-QUEUE-23, BM-QUEUE-54: the scope note shows on a lookup queue and not on the All tab', async () => {
    const page = renderQueuePage();

    await selectTab(/^Admitted/);
    expect(await screen.findByText(SCOPE_NOTE)).toBeInTheDocument();

    await selectTab(/^All/);
    expect(screen.queryByText(SCOPE_NOTE)).not.toBeInTheDocument();
    await settleQueries(page.client);
  });
});

describe('PatientQueues wiring: filter', () => {
  const FILTER_LABEL = 'Filter by name or identifier';

  it('BM-QUEUE-28, BM-QUEUE-30: the selected tab count follows the typed text, and the text is gone on the next queue and the first queue shows its full count again', async () => {
    const page = renderQueuePage();
    const tabs = await queueTabs();
    const filter = await screen.findByLabelText(FILTER_LABEL);
    await waitFor(() => expect(filter).toBeEnabled());
    await userEvent.type(filter, 'Name P1');
    await waitFor(() =>
      expect(tabs[0]).toHaveAccessibleName('To Admit 1 patient'),
    );

    await selectTab(/^To Discharge/);

    expect(await screen.findByLabelText(FILTER_LABEL)).toHaveValue('');
    await waitFor(() =>
      expect(tabs[0]).toHaveAccessibleName('To Admit 2 patients'),
    );
    await settleQueries(page.client);
  });
});
