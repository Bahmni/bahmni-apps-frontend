import { NotificationProvider } from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { settleQueries } from '../../../__tests__/settle';
import { INPATIENT_ROUTES } from '../../../constants/routes';
import { InpatientDataError } from '../../../domain/errors';
import { toAppPath } from '../../../domain/navigation';
import {
  ConfigProvider,
  inpatientConfig,
} from '../../../pages/__tests__/bedPageFixtures';
import type { InpatientConfig } from '../../../providers/inpatientConfig/models';
import { inpatientKeys } from '../../../services/queryKeys';
import { getQueueRows, type QueueDefinition } from '../../../services/queue';
import { QueueLookupPanel } from '../QueueLookupPanel';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getUserLoginLocation: () => ({ uuid: 'L1', name: 'Ward' }),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useActivePractitioner: () => ({ practitioner: { uuid: 'PR1' } }),
}));
jest.mock('../../../services/queue', () => ({ getQueueRows: jest.fn() }));

const mockGetQueueRows = getQueueRows as jest.Mock;

const definition: QueueDefinition = {
  id: 'bahmni.adt.patients.search.patientsAdmitted',
  searchHandler: 'emrapi.sqlSearch.admittedPatients',
  forwardUrl: '#/bedManagement/patient/{{patientUuid}}',
};

const row = (
  uuid: string,
  name: string,
  overrides: Record<string, unknown> = {},
) => ({
  uuid,
  name,
  identifier: `ID-${uuid}`,
  activeVisitUuid: `V-${uuid}`,
  hasBeenAdmitted: true,
  ...overrides,
});

const FILTER_LABEL = 'Filter by name or identifier';

const LocationProbe = () => (
  <div data-testid="path">{useLocation().pathname}</div>
);

// The page owns the filter text (QueueTabs); the panel gets it as props, so the test holds it the same way.
const PanelWithFilter = () => {
  const [filterText, setFilterText] = useState('');
  return (
    <QueueLookupPanel
      definition={definition}
      filterText={filterText}
      onFilterChange={setFilterText}
    />
  );
};

const renderPanel = (config: Partial<InpatientConfig> = {}) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <NotificationProvider>
        <ConfigProvider config={inpatientConfig(config)}>
          <MemoryRouter initialEntries={['/queues']}>
            <Routes>
              <Route path="/queues" element={<PanelWithFilter />} />
              <Route
                path={toAppPath(INPATIENT_ROUTES.bedByPatient)}
                element={<LocationProbe />}
              />
            </Routes>
          </MemoryRouter>
        </ConfigProvider>
      </NotificationProvider>
    </QueryClientProvider>,
  );
  return client;
};

afterEach(() => {
  mockGetQueueRows.mockReset();
});

describe('QueueLookupPanel', () => {
  it('FR-QUEUE-014: the rows are tiles in the order the server returned them', async () => {
    mockGetQueueRows.mockResolvedValue([
      row('P2', 'Zed Last'),
      row('P1', 'Ann First'),
    ]);
    const client = renderPanel();

    const tiles = await screen.findAllByRole('button');
    expect(tiles).toHaveLength(2);
    expect(tiles[0]).toHaveAccessibleName('Zed Last, ID-P2, Admitted');
    expect(tiles[1]).toHaveAccessibleName('Ann First, ID-P1, Admitted');
    await settleQueries(client);
  });

  it('BM-QUEUE-24: with preferExtraIdInSearchResults configured the tiles show the extra identifier instead of the identifier', async () => {
    mockGetQueueRows.mockResolvedValue([
      row('P1', 'Ann One', { extraIdentifier: 'EXTRA-1' }),
    ]);
    const client = renderPanel({ preferExtraIdInSearchResults: true });

    expect(
      await screen.findByRole('button', {
        name: 'Ann One, EXTRA-1, Admitted',
      }),
    ).toBeVisible();
    expect(screen.queryByText('ID-P1')).not.toBeInTheDocument();
    await settleQueries(client);
  });

  describe('filter', () => {
    it('DEF-QUEUE-18: the filter input has a visible label and the stable id', async () => {
      mockGetQueueRows.mockResolvedValue([row('P1', 'Ann One')]);
      const client = renderPanel();

      const input = await screen.findByLabelText(FILTER_LABEL);
      expect(input).toHaveAttribute('id', 'queue-filter-input');
      expect(screen.getByText(FILTER_LABEL)).toBeVisible();
      await screen.findByRole('button', { name: /^Ann One/ });
      await settleQueries(client);
    });

    it('FR-QUEUE-017: typing narrows the tiles and clearing the text restores them all', async () => {
      mockGetQueueRows.mockResolvedValue([
        row('P1', 'Ann One'),
        row('P2', 'Bob Two'),
      ]);
      const client = renderPanel();
      const input = await screen.findByLabelText(FILTER_LABEL);
      await screen.findAllByRole('button');

      await userEvent.type(input, 'bob');
      expect(screen.getAllByRole('button')).toHaveLength(1);
      expect(screen.getByRole('button', { name: /^Bob Two/ })).toBeVisible();

      await userEvent.clear(input);
      expect(screen.getAllByRole('button')).toHaveLength(2);
      await settleQueries(client);
    });

    it('BM-QUEUE-29: Enter opens the patient only when exactly one row matches (none or two: nothing happens)', async () => {
      mockGetQueueRows.mockResolvedValue([
        row('P1', 'Ann One'),
        row('P2', 'Ann Two'),
      ]);
      const client = renderPanel();
      const input = await screen.findByLabelText(FILTER_LABEL);
      await screen.findAllByRole('button');

      await userEvent.type(input, 'zzz{Enter}');
      expect(screen.queryByTestId('path')).not.toBeInTheDocument();

      await userEvent.clear(input);
      await userEvent.type(input, 'ann{Enter}');
      expect(screen.queryByTestId('path')).not.toBeInTheDocument();

      await userEvent.type(input, ' one{Enter}');
      expect(await screen.findByTestId('path')).toHaveTextContent(
        '/inpatient-management/ward-management/beds/patient/P1',
      );
      await settleQueries(client);
    });

    it('BM-QUEUE-31: rows exist but none match: the no-match text, not the empty-queue text', async () => {
      mockGetQueueRows.mockResolvedValue([row('P1', 'Ann One')]);
      const client = renderPanel();
      const input = await screen.findByLabelText(FILTER_LABEL);
      await screen.findAllByRole('button');

      await userEvent.type(input, 'zzz');

      expect(screen.getByRole('status')).toHaveTextContent(
        'No patients match the filter',
      );
      expect(
        screen.queryByText('No patients in this queue'),
      ).not.toBeInTheDocument();
      await settleQueries(client);
    });
  });

  describe('states', () => {
    const EMPTY_TEXT = 'No patients in this queue';

    it('BM-QUEUE-21: while the first request is pending the tile area is busy skeleton tiles, not the empty text', async () => {
      mockGetQueueRows.mockReturnValue(new Promise(() => undefined));
      const client = renderPanel();

      const busy = await screen.findByTestId('queue-loading-test-id');
      expect(busy).toHaveAttribute('aria-busy', 'true');
      expect(screen.getByLabelText(FILTER_LABEL)).toBeDisabled();
      expect(screen.queryByText(EMPTY_TEXT)).not.toBeInTheDocument();
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
      await settleQueries(client, 1);
    });

    it('DEF-QUEUE-22, BM-QUEUE-19: a successful empty result shows the empty text, not the no-match text', async () => {
      mockGetQueueRows.mockResolvedValue([]);
      const client = renderPanel();

      expect(await screen.findByRole('status')).toHaveTextContent(EMPTY_TEXT);
      expect(
        screen.queryByText('No patients match the filter'),
      ).not.toBeInTheDocument();
      await settleQueries(client);
    });

    it('DEF-QUEUE-04, BM-QUEUE-15: a failed request without data shows an alert with Retry and no tiles', async () => {
      mockGetQueueRows.mockRejectedValue(new InpatientDataError('server'));
      const client = renderPanel();

      const error = await screen.findByTestId('queue-load-error-test-id');
      expect(within(error).getByRole('alert')).toHaveTextContent(
        'Could not load this queue.',
      );
      expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
      expect(screen.queryByTestId('queue-tile-list-test-id')).toBeNull();
      expect(screen.queryByText(EMPTY_TEXT)).not.toBeInTheDocument();
      await settleQueries(client);
    });

    it('BM-QUEUE-16: Retry requests this queue once more and shows the rows on success', async () => {
      mockGetQueueRows
        .mockRejectedValueOnce(new InpatientDataError('server'))
        .mockResolvedValueOnce([row('P1', 'Ann One')]);
      const client = renderPanel();
      await userEvent.click(
        await screen.findByRole('button', { name: 'Retry' }),
      );

      expect(
        await screen.findByRole('button', { name: /^Ann One/ }),
      ).toBeVisible();
      expect(mockGetQueueRows).toHaveBeenCalledTimes(2);
      expect(screen.queryByTestId('queue-load-error-test-id')).toBeNull();
      await settleQueries(client);
    });

    it('BM-QUEUE-18: a background refetch keeps the previous tiles until the new rows arrive', async () => {
      mockGetQueueRows.mockResolvedValueOnce([row('P1', 'Ann One')]);
      const client = renderPanel();
      await screen.findByRole('button', { name: /^Ann One/ });
      let release: (rows: unknown[]) => void = () => undefined;
      mockGetQueueRows.mockReturnValueOnce(
        new Promise((resolve) => {
          release = resolve;
        }),
      );

      await act(async () => {
        void client.invalidateQueries({
          queryKey: inpatientKeys.queue(definition.id),
        });
      });
      await waitFor(() => expect(mockGetQueueRows).toHaveBeenCalledTimes(2));

      expect(screen.getByRole('button', { name: /^Ann One/ })).toBeVisible();
      expect(screen.queryByText(EMPTY_TEXT)).not.toBeInTheDocument();
      expect(screen.queryByTestId('queue-loading-test-id')).toBeNull();

      await act(async () => release([row('P2', 'Bob Two')]));
      expect(
        await screen.findByRole('button', { name: /^Bob Two/ }),
      ).toBeVisible();
      await settleQueries(client);
    });
  });
});
