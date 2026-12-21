import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { flushUpdates, settleQueries } from '../../__tests__/settle';
import type { QueueExtensionMap } from '../../types/queue';
import {
  FIVE_ENTRY_MAP,
  HANDLERS,
  PATIENT_ROUTE_TEST_ID,
  admittedRow,
  arrangeQueueServices,
  queueRow,
  queueTabs,
  renderQueuePage,
  requestFailure,
  selectTab,
  setLocationCookie,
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

describe('PatientQueues accessibility', () => {
  it('BM-QUEUE-48: a queue with admitted tiles and the labelled filter has no violations', async () => {
    const page = renderQueuePage();
    await selectTab(/^Admitted/);
    await screen.findByRole('button', { name: /Admitted$/ });
    await settleQueries(page.client);

    expect(await axe(page.container)).toHaveNoViolations();
  });

  it('BM-QUEUE-48: an empty queue has no violations', async () => {
    const state = arrangeQueueServices();
    state.rows[HANDLERS.toAdmit] = [];
    const page = renderQueuePage();
    await screen.findByText('No patients in this queue');
    await settleQueries(page.client);

    expect(await axe(page.container)).toHaveNoViolations();
  });

  it('BM-QUEUE-48: a queue that failed to load has no violations', async () => {
    const state = arrangeQueueServices();
    state.rows[HANDLERS.toAdmit] = requestFailure();
    const page = renderQueuePage();
    await screen.findByTestId('queue-load-error-test-id');
    await settleQueries(page.client);

    expect(await axe(page.container)).toHaveNoViolations();
  });

  it('BM-QUEUE-48: a queue that is still loading has no violations', async () => {
    const state = arrangeQueueServices();
    state.rows[HANDLERS.toAdmit] = new Promise(
      () => undefined,
    ) as unknown as Array<Record<string, unknown>>;
    const page = renderQueuePage();
    await screen.findByTestId('queue-loading-test-id');
    await flushUpdates();
    await settleQueries(page.client, 1);

    expect(await axe(page.container)).toHaveNoViolations();
  });

  it('BM-QUEUE-48: the page without any permitted queue has no violations', async () => {
    const noAccess: QueueExtensionMap = Object.fromEntries(
      Object.entries(FIVE_ENTRY_MAP).map(([key, entry]) => [
        key,
        { ...entry, requiredPrivilege: 'app:other' },
      ]),
    );
    arrangeQueueServices({ config: noAccess });
    const page = renderQueuePage();
    await screen.findByTestId('queue-none-available-test-id');
    await settleQueries(page.client);

    expect(await axe(page.container)).toHaveNoViolations();
  });

  it('BM-QUEUE-48: the All search with results has no violations', async () => {
    arrangeQueueServices({
      searchResults: [queueRow('P1'), admittedRow('P2')],
    });
    const page = renderQueuePage();
    await selectTab(/^All/);
    await userEvent.type(await screen.findByRole('textbox'), 'Name{Enter}');
    await screen.findByRole('button', { name: /^Name P2/ });
    await settleQueries(page.client);

    expect(await axe(page.container)).toHaveNoViolations();
  });
});

describe('PatientQueues keyboard', () => {
  it('DEF-QUEUE-07, BM-QUEUE-49: Tab reaches the tab list, arrows switch tabs, Tab again reaches the filter and then the tiles, and Enter on a tile opens the patient', async () => {
    const page = renderQueuePage();
    const tabs = await queueTabs();
    await waitFor(() =>
      expect(tabs[1]).toHaveAccessibleName('Admitted 1 patient'),
    );

    await userEvent.tab();
    expect(tabs[0]).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(tabs[1]).toHaveFocus();
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');

    await userEvent.tab();
    expect(
      await screen.findByLabelText('Filter by name or identifier'),
    ).toHaveFocus();
    await userEvent.tab();
    expect(
      await screen.findByRole('button', { name: /^Name P3/ }),
    ).toHaveFocus();
    await userEvent.keyboard('{Enter}');

    expect(
      await screen.findByTestId(PATIENT_ROUTE_TEST_ID),
    ).toBeInTheDocument();
    expect(page.url).toBe(
      '/inpatient-management/ward-management/beds/patient/P3',
    );
    await settleQueries(page.client);
  });

  it('DEF-QUEUE-19, BM-QUEUE-49: selecting a tab with arrows, Enter, Space or the pointer never moves focus off that tab', async () => {
    const page = renderQueuePage();
    const tabs = await queueTabs();
    await waitFor(() =>
      expect(tabs[3]).toHaveAccessibleName('To Discharge 2 patients'),
    );
    const filter = () => screen.getByLabelText('Filter by name or identifier');

    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(tabs[0]).toHaveFocus();

    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(tabs[2]).toHaveFocus();
    expect(tabs[2]).toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard('{Enter}');
    expect(tabs[2]).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard(' ');
    expect(tabs[3]).toHaveFocus();
    expect(tabs[3]).toHaveAttribute('aria-selected', 'true');
    expect(filter()).not.toHaveFocus();

    await userEvent.click(tabs[1]);
    expect(tabs[1]).toHaveFocus();
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(filter()).not.toHaveFocus();
    await settleQueries(page.client);
  });
});
