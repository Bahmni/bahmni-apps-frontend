import { getIdentifierTypes } from '@bahmni/services';
import { NotificationProvider, useNotification } from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { LEGACY_PATIENT_FORWARD_URL } from '../../../constants/queue';
import { INPATIENT_ROUTES } from '../../../constants/routes';
import { toAppPath } from '../../../domain/navigation';
import {
  ConfigProvider,
  inpatientConfig,
} from '../../../pages/__tests__/bedPageFixtures';
import { searchPatientsForQueues } from '../../../services/patientSearch';
import type { QueueDefinition } from '../../../services/queue';
import { QueueAllSearch } from '../QueueAllSearch';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getUserLoginLocation: () => ({ uuid: 'L1', name: 'Ward' }),
  getIdentifierTypes: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useNotification: jest.fn(),
}));
jest.mock('../../../services/patientSearch', () => ({
  searchPatientsForQueues: jest.fn(),
}));

const mockSearch = searchPatientsForQueues as jest.Mock;
const mockIdentifierTypes = getIdentifierTypes as jest.Mock;
const addNotification = jest.fn();

const allQueue: QueueDefinition = {
  id: 'bahmni.adt.patients.search.allPatients',
  translationKey: 'MODULE_LABEL_ALL_KEY',
  forwardUrl: LEGACY_PATIENT_FORWARD_URL,
};

const found = (uuid: string, overrides: Record<string, unknown> = {}) => ({
  uuid,
  identifier: `ID-${uuid}`,
  givenName: 'Ann',
  familyName: uuid,
  activeVisitUuid: '',
  ...overrides,
});

const LocationProbe = () => (
  <div data-testid="path">{useLocation().pathname}</div>
);

const tree = (definition: QueueDefinition, config = inpatientConfig()) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    <NotificationProvider>
      <ConfigProvider config={config}>
        <MemoryRouter initialEntries={['/queues']}>
          <Routes>
            <Route
              path="/queues"
              element={<QueueAllSearch definition={definition} />}
            />
            <Route
              path={toAppPath(INPATIENT_ROUTES.bedByPatient)}
              element={<LocationProbe />}
            />
          </Routes>
        </MemoryRouter>
      </ConfigProvider>
    </NotificationProvider>
  </QueryClientProvider>
);

const renderSearch = (
  definition: QueueDefinition = allQueue,
  config = inpatientConfig(),
) => render(tree(definition, config));

const searchBox = () =>
  screen.findByRole('textbox', { name: /Search Name\//i });
const searchButton = () => screen.getByRole('button', { name: 'Search' });
const submit = async (term: string) => {
  await userEvent.type(await searchBox(), term);
  await userEvent.click(searchButton());
};

beforeEach(() => {
  jest.clearAllMocks();
  mockIdentifierTypes.mockResolvedValue([
    { name: 'Patient Identifier', primary: false },
    { name: 'Bahmni Id', primary: true },
  ]);
  (useNotification as jest.Mock).mockReturnValue({ addNotification });
});

describe('QueueAllSearch', () => {
  it('DEF-QUEUE-12, BM-QUEUE-36: Search is disabled for an empty or whitespace-only term (Enter sends no request) and enabled otherwise', async () => {
    renderSearch();
    const input = await searchBox();
    expect(searchButton()).toBeDisabled();
    await userEvent.type(input, '{Enter}');

    await userEvent.type(input, '   ');
    expect(searchButton()).toBeDisabled();
    await userEvent.type(input, '{Enter}');
    expect(mockSearch).not.toHaveBeenCalled();

    await userEvent.type(input, 'Ann');
    expect(searchButton()).toBeEnabled();
  });

  it('FR-QUEUE-021: while a search is in flight the Searching indicator shows and Search stays disabled', async () => {
    mockSearch.mockReturnValue(new Promise(() => undefined));
    renderSearch();

    await submit('Ann');

    expect(await screen.findByText('Searching')).toBeVisible();
    expect(searchButton()).toBeDisabled();
  });

  it('BM-QUEUE-37: exactly one openable result opens that patient at once and shows no tile', async () => {
    mockSearch.mockResolvedValue([found('P1')]);
    renderSearch();

    await submit('Ann');

    expect(await screen.findByTestId('path')).toHaveTextContent(
      '/inpatient-management/ward-management/beds/patient/P1',
    );
    expect(screen.queryByRole('button', { name: /^Ann/ })).toBeNull();
  });

  it('BM-QUEUE-24, BM-QUEUE-38: two results render two tiles (showing the extra identifier when configured), nothing opens at once, and a tile opens its own patient', async () => {
    mockSearch.mockResolvedValue([
      found('P1'),
      found('P2', { extraIdentifier: 'EXTRA-P2' }),
    ]);
    renderSearch(
      allQueue,
      inpatientConfig({ preferExtraIdInSearchResults: true }),
    );

    await submit('Ann');

    const tiles = await screen.findAllByRole('button', { name: /^Ann P/ });
    expect(tiles).toHaveLength(2);
    expect(tiles[1]).toHaveTextContent('EXTRA-P2');
    expect(tiles[1]).not.toHaveTextContent('ID-P2');
    expect(screen.queryByTestId('path')).not.toBeInTheDocument();
    await userEvent.click(tiles[1]);
    expect(await screen.findByTestId('path')).toHaveTextContent(
      '/beds/patient/P2',
    );
  });

  it('DEF-QUEUE-01, BM-QUEUE-39: no result after a search shows the translated "No results found", never the key', async () => {
    mockSearch.mockResolvedValue([]);
    renderSearch();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await submit('nobody');

    expect(await screen.findByRole('status')).toHaveTextContent(
      'No results found',
    );
    expect(screen.queryByText('NO_RESULTS_FOUND')).not.toBeInTheDocument();
  });

  it('FR-QUEUE-034: the placeholder names the primary identifier type', async () => {
    renderSearch();

    expect(
      await screen.findByRole('textbox', { name: /Search Name\/Bahmni Id/ }),
    ).toHaveAttribute(
      'placeholder',
      expect.stringContaining('Search Name/Bahmni Id'),
    );
  });

  it.each([
    [
      'the identifier types cannot be loaded',
      () => Promise.reject(new Error('x')),
    ],
    [
      'no identifier type is primary',
      () => Promise.resolve([{ name: 'Other', primary: false }]),
    ],
  ])(
    'DEF-QUEUE-13, BM-QUEUE-42: when %s the placeholder uses the fallback name and the search stays usable',
    async (_case, answer) => {
      mockIdentifierTypes.mockImplementation(answer);
      mockSearch.mockResolvedValue([]);
      renderSearch();

      expect(
        await screen.findByRole('textbox', {
          name: /Search Name\/Patient Identifier/,
        }),
      ).toBeInTheDocument();
      await submit('Ann');
      expect(await screen.findByRole('status')).toHaveTextContent(
        'No results found',
      );
    },
  );

  it('BM-QUEUE-55: a single result without a uuid is shown as a disabled tile and is not opened', async () => {
    mockSearch.mockResolvedValue([found('', { identifier: 'ABC1' })]);
    renderSearch();

    await submit('Ann');

    const tile = await screen.findByRole('button', { name: /^Ann/ });
    expect(tile).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByTestId('path')).not.toBeInTheDocument();
  });

  it('BM-QUEUE-55: a single result whose link is refused is shown as a tile and is not opened or announced at once', async () => {
    mockSearch.mockResolvedValue([found('P1')]);
    renderSearch({
      ...allQueue,
      forwardUrl: '/other/{{patientUuid}}/{{visitUuid}}',
    });

    await submit('Ann');

    expect(
      await screen.findByRole('button', { name: /^Ann P1/ }),
    ).toBeVisible();
    expect(addNotification).not.toHaveBeenCalled();
  });

  it('BM-QUEUE-41: after a failed search the input keeps its text, no tiles remain and Search is enabled again', async () => {
    mockSearch.mockResolvedValueOnce([found('P1'), found('P2')]);
    renderSearch();
    await submit('Ann');
    expect(
      await screen.findAllByRole('button', { name: /^Ann P/ }),
    ).toHaveLength(2);

    mockSearch.mockRejectedValueOnce(new Error('server'));
    await userEvent.click(searchButton());

    await waitFor(() =>
      expect(screen.queryAllByRole('button', { name: /^Ann P/ })).toHaveLength(
        0,
      ),
    );
    expect(screen.getByRole('textbox', { name: /Search Name\// })).toHaveValue(
      'Ann',
    );
    expect(searchButton()).toBeEnabled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
