import { getIdentifierTypes } from '@bahmni/services';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { settleQueries } from '../../__tests__/settle';
import { LAST_QUEUE_STORAGE_KEY } from '../../constants/queue';
import type { QueueExtensionMap } from '../../types/queue';
import {
  FIVE_ENTRY_MAP,
  HANDLERS,
  PATIENT_ROUTE_TEST_ID,
  QUEUE_IDS,
  arrangeQueueServices,
  queueRow,
  queueTabs,
  renderQueuePage,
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

describe('PatientQueues wiring: keep my place', () => {
  const openFirstTile = async (name: RegExp) =>
    userEvent.click(await screen.findByRole('button', { name }));

  it('BM-QUEUE-09: Back from a patient selects the queue that was open', async () => {
    const page = renderQueuePage();
    await selectTab(/^Admitted/);
    await openFirstTile(/^Name P3/);
    expect(
      await screen.findByTestId(PATIENT_ROUTE_TEST_ID),
    ).toBeInTheDocument();

    await act(async () => page.navigate(-1));

    expect((await queueTabs())[1]).toHaveAttribute('aria-selected', 'true');
    await settleQueries(page.client);
  });

  it('DEF-QUEUE-02, BM-QUEUE-22: with a remembered non-first queue the first tab count still resolves', async () => {
    globalThis.sessionStorage.setItem(
      LAST_QUEUE_STORAGE_KEY,
      QUEUE_IDS.toDischarge,
    );
    const page = renderQueuePage();

    const tabs = await queueTabs();
    expect(tabs[3]).toHaveAttribute('aria-selected', 'true');
    await waitFor(() =>
      expect(tabs[0]).toHaveAccessibleName('To Admit 2 patients'),
    );
    await settleQueries(page.client);
  });

  it('DEF-QUEUE-06, BM-QUEUE-17: going to a patient and back requests every lookup queue again', async () => {
    const page = renderQueuePage();
    await openFirstTile(/^Name P1/);
    await screen.findByTestId(PATIENT_ROUTE_TEST_ID);
    await settleQueries(page.client);
    Object.values(HANDLERS).forEach((handler) =>
      expect(sqlCalls(handler)).toHaveLength(1),
    );

    await act(async () => page.navigate(-1));
    await queueTabs();
    await settleQueries(page.client);

    Object.values(HANDLERS).forEach((handler) =>
      expect(sqlCalls(handler)).toHaveLength(2),
    );
  });

  it('BM-QUEUE-18: selecting another queue and coming back requests each queue on selection, and selecting the selected tab requests nothing', async () => {
    const page = renderQueuePage();
    const tabs = await queueTabs();
    await waitFor(() =>
      expect(tabs[0]).toHaveAccessibleName('To Admit 2 patients'),
    );
    await settleQueries(page.client);
    expect(sqlCalls(HANDLERS.admitted)).toHaveLength(1);
    expect(sqlCalls(HANDLERS.toAdmit)).toHaveLength(1);

    await selectTab(/^Admitted/);
    await screen.findByRole('button', { name: /^Name P3/ });
    await settleQueries(page.client);
    expect(sqlCalls(HANDLERS.admitted)).toHaveLength(2);

    await selectTab(/^To Admit/);
    await screen.findByRole('button', { name: /^Name P1/ });
    await settleQueries(page.client);
    expect(sqlCalls(HANDLERS.toAdmit)).toHaveLength(2);

    await selectTab(/^To Admit/);
    await settleQueries(page.client);
    expect(sqlCalls()).toHaveLength(6);
  });
});

describe('PatientQueues wiring: deployment control', () => {
  it('DEF-QUEUE-03, BM-QUEUE-46: a configured refreshTime and a window focus cause no queue request after the page is idle', async () => {
    const admittedKey = 'bahmniAdtPatientsSearchPatientsAdmitted';
    const config: QueueExtensionMap = {
      ...FIVE_ENTRY_MAP,
      [admittedKey]: {
        ...FIVE_ENTRY_MAP[admittedKey],
        extensionParams: {
          ...FIVE_ENTRY_MAP[admittedKey].extensionParams,
          refreshTime: 30,
        },
      },
    };
    arrangeQueueServices({ config });
    jest.useFakeTimers({ advanceTimers: true });
    try {
      const page = renderQueuePage();
      await queueTabs();
      await settleQueries(page.client);
      expect(sqlCalls()).toHaveLength(4);

      await act(async () => {
        await jest.advanceTimersByTimeAsync(60_000);
      });
      act(() => {
        window.dispatchEvent(new Event('focus'));
        window.dispatchEvent(new Event('visibilitychange'));
      });
      await settleQueries(page.client);

      expect(sqlCalls()).toHaveLength(4);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('PatientQueues wiring: the All tab', () => {
  it('FR-QUEUE-024: leaving the All tab and coming back shows an empty search box and no results', async () => {
    arrangeQueueServices({
      searchResults: [queueRow('S1'), queueRow('S2')],
    });
    const page = renderQueuePage();
    await selectTab(/^All/);
    await userEvent.type(await screen.findByRole('textbox'), 'Name{Enter}');
    expect(
      await screen.findByRole('button', { name: /^Name S1/ }),
    ).toBeInTheDocument();

    await selectTab(/^To Admit/);
    await screen.findByRole('button', { name: /^Name P1/ });
    await selectTab(/^All/);

    expect(await screen.findByRole('textbox')).toHaveValue('');
    expect(screen.queryByRole('button', { name: /^Name S/ })).toBeNull();
    await settleQueries(page.client);
  });

  it('FR-QUEUE-034: the identifier types are requested only once the All tab is selected', async () => {
    const page = renderQueuePage();
    await queueTabs();
    await settleQueries(page.client);
    expect(getIdentifierTypes).not.toHaveBeenCalled();

    await selectTab(/^All/);

    await waitFor(() => expect(getIdentifierTypes).toHaveBeenCalledTimes(1));
    await settleQueries(page.client);
  });
});
