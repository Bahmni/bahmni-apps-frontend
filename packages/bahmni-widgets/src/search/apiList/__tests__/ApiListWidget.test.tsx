import { get, getConfig, getUserLoginLocation } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import ApiListWidget from '../ApiListWidget';
import { ApiListConfig } from '../models';

let mockPractitioner: {
  practitioner: { uuid: string } | null;
  loading: boolean;
};
let mockUserPrivileges: { uuid: string; name: string }[];

jest.mock('../../../activePractitioner', () => ({
  useActivePractitioner: () => mockPractitioner,
}));

jest.mock('../../../hooks/usePatientUUID', () => ({
  usePatientUUID: () => null,
}));

jest.mock('../../../userPrivileges/useUserPrivilege', () => ({
  useUserPrivilege: () => ({ userPrivileges: mockUserPrivileges }),
}));

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getConfig: jest.fn(),
  get: jest.fn(),
  getUserLoginLocation: jest.fn(),
  useTranslation: () => ({ t: (key: string) => key }),
}));

let mockTableProps: any;
jest.mock('../../shared/components/ResultsTable', () => ({
  __esModule: true,
  default: (props: any) => {
    mockTableProps = props;
    return (
      <ul data-testid="results-table">
        {props.results.map((row: any) => (
          <li key={row.uuid}>{row.name}</li>
        ))}
      </ul>
    );
  },
}));

const mockGetConfig = getConfig as jest.Mock;
const mockGet = get as jest.Mock;
const mockGetUserLoginLocation = getUserLoginLocation as jest.Mock;
const mockAssign = jest.fn();

const config: ApiListConfig = {
  view: 'table',
  url: '/openmrs/ws/rest/v1/bahmnicore/sql',
  params: {
    q: 'emrapi.sqlSearch.activePatientsByProvider',
    v: 'full',
    location_uuid: '{locationUuid}',
    provider_uuid: '{providerUuid}',
  },
  pageSize: 10,
  resultFields: [
    {
      translationKey: 'PATIENT_QUEUE_COLUMN_NAME',
      expression: 'name',
      action: 'openPatient',
    },
    {
      translationKey: 'PATIENT_QUEUE_COLUMN_IDENTIFIER',
      expression: 'identifier',
    },
  ],
  actions: [
    {
      key: 'openPatient',
      type: 'navigate',
      requiredPrivileges: ['app:clinical'],
      navigationURL: '/bahmni-v2/clinical/{uuid}',
    },
  ],
};

const rows = [
  { uuid: 'uuid-1', name: 'Abdi Iticha', identifier: 'ABC200004' },
  { uuid: 'uuid-2', name: 'Amina Yusuf', identifier: 'ABC200005' },
];

describe('ApiListWidget', () => {
  const originalLocation = window.location;
  let queryClient: QueryClient;

  const renderWidget = (
    extensionParams: object = { configUrl: '/c.json' },
    label?: string,
  ) =>
    render(
      <QueryClientProvider client={queryClient}>
        <ApiListWidget extensionParams={extensionParams} label={label} />
      </QueryClientProvider>,
    );

  const search = (value: string) =>
    fireEvent.change(screen.getByTestId('api-list-searchbar-test-id'), {
      target: { value },
    });

  beforeAll(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { assign: mockAssign },
    });
  });

  afterAll(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    mockPractitioner = { practitioner: { uuid: 'prov-1' }, loading: false };
    mockUserPrivileges = [{ uuid: 'priv-1', name: 'app:clinical' }];
    mockGetUserLoginLocation.mockReturnValue({ uuid: 'loc-1', name: 'OPD' });
    mockGetConfig.mockResolvedValue(config);
    mockGet.mockResolvedValue(rows);
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('shows a loading skeleton while the config loads', () => {
    mockGetConfig.mockReturnValue(new Promise(() => undefined));
    renderWidget();
    expect(screen.getByTestId('api-list-loading-test-id')).toBeInTheDocument();
  });

  it('loads the config from the configUrl with the apiList schema', async () => {
    renderWidget({ configUrl: '/queue/myPatientsConfig.json' });
    await screen.findByTestId('results-table');
    expect(mockGetConfig).toHaveBeenCalledWith(
      '/queue/myPatientsConfig.json',
      expect.objectContaining({ title: 'apiList widget config' }),
    );
  });

  it('requests the list with placeholders resolved from the session', async () => {
    renderWidget();
    await screen.findByTestId('results-table');
    expect(mockGet).toHaveBeenCalledWith('/openmrs/ws/rest/v1/bahmnicore/sql', {
      params: {
        q: 'emrapi.sqlSearch.activePatientsByProvider',
        v: 'full',
        location_uuid: 'loc-1',
        provider_uuid: 'prov-1',
      },
    });
  });

  it('renders every row in the table with the configured fields, actions and page size', async () => {
    renderWidget();
    await screen.findByTestId('results-table');
    expect(screen.getByText('Abdi Iticha')).toBeInTheDocument();
    expect(screen.getByText('Amina Yusuf')).toBeInTheDocument();
    expect(mockTableProps).toEqual(
      expect.objectContaining({
        id: expect.stringMatching(/^api-list-results-table-/),
        testId: 'api-list-results-table',
        title: '',
        config: {
          resultFields: config.resultFields.map((field) => ({
            ...field,
            enableSort: true,
          })),
          actions: config.actions,
        },
        defaultPageSize: 10,
        emptyStateMessage: 'API_LIST_NO_RESULTS',
      }),
    );
  });

  it('uses the tab label as the accessible name of the table', async () => {
    renderWidget({ configUrl: '/c.json' }, 'Active Patients');
    await screen.findByTestId('results-table');
    expect(mockTableProps.ariaLabel).toBe('Active Patients');
  });

  it('gives each widget instance its own element ids so several tabs can be mounted together', async () => {
    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <ApiListWidget extensionParams={{ configUrl: '/first.json' }} />
        <ApiListWidget extensionParams={{ configUrl: '/second.json' }} />
      </QueryClientProvider>,
    );
    await waitFor(() =>
      expect(screen.getAllByTestId('results-table')).toHaveLength(2),
    );

    const ids = Array.from(container.querySelectorAll('[id]')).map(
      (element) => element.id,
    );
    expect(ids.length).toBeGreaterThan(2);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('passes the search term to the table, so the page only resets when the search changes', async () => {
    renderWidget();
    await screen.findByTestId('results-table');
    expect(mockTableProps.pageResetKey).toBe('');

    search('amina');
    expect(mockTableProps.pageResetKey).toBe('amina');
  });

  it('shows the whole list when the config has no page size', async () => {
    const { pageSize: _pageSize, ...withoutPageSize } = config;
    mockGetConfig.mockResolvedValue(withoutPageSize);
    renderWidget();
    await screen.findByTestId('results-table');
    expect(mockTableProps.defaultPageSize).toBeUndefined();
  });

  describe('reporting the row count', () => {
    const onCountChange = jest.fn();
    const renderCounting = () =>
      render(
        <QueryClientProvider client={queryClient}>
          <ApiListWidget
            extensionParams={{ configUrl: '/c.json' }}
            onCountChange={onCountChange}
          />
        </QueryClientProvider>,
      );

    beforeEach(() => onCountChange.mockClear());

    it('reports an unknown count until the rows have loaded, then the total', async () => {
      renderCounting();
      expect(onCountChange).toHaveBeenCalledWith(null);
      await screen.findByTestId('results-table');
      expect(onCountChange).toHaveBeenLastCalledWith(2);
    });

    it('reports the filtered count while a search term is typed, and the total again once cleared', async () => {
      renderCounting();
      await screen.findByTestId('results-table');

      search('amina');
      expect(onCountChange).toHaveBeenLastCalledWith(1);

      search('nobody');
      expect(onCountChange).toHaveBeenLastCalledWith(0);

      search('');
      expect(onCountChange).toHaveBeenLastCalledWith(2);
    });

    it('does not report a number when the list fails to load', async () => {
      mockGet.mockRejectedValue(new Error('500'));
      renderCounting();
      await screen.findByTestId('api-list-error-test-id');
      expect(onCountChange).not.toHaveBeenCalledWith(expect.any(Number));
    });
  });

  it('enables sorting on every column unless the config turns it off', async () => {
    mockGetConfig.mockResolvedValue({
      ...config,
      resultFields: [
        { translationKey: 'A', expression: 'name' },
        { translationKey: 'B', expression: 'identifier', enableSort: false },
      ],
    });
    renderWidget();
    await screen.findByTestId('results-table');
    expect(
      mockTableProps.config.resultFields.map((field: any) => field.enableSort),
    ).toEqual([true, false]);
  });

  it('does not sort a photo column unless the config asks for it', async () => {
    mockGetConfig.mockResolvedValue({
      ...config,
      resultFields: [
        { translationKey: 'PHOTO', expression: 'photo', type: 'image' },
        { translationKey: 'A', expression: 'name' },
      ],
    });
    renderWidget();
    await screen.findByTestId('results-table');
    expect(
      mockTableProps.config.resultFields.map((field: any) => field.enableSort),
    ).toEqual([false, true]);
  });

  it('shows the default search placeholder, or the configured one', async () => {
    renderWidget();
    expect(
      await screen.findByPlaceholderText(
        'REGISTRATION_PATIENT_SEARCH_INPUT_PLACEHOLDER',
      ),
    ).toBeInTheDocument();
  });

  it('uses the configured search placeholder key', async () => {
    mockGetConfig.mockResolvedValue({
      ...config,
      searchPlaceholder: 'CUSTOM_PLACEHOLDER',
    });
    renderWidget();
    expect(
      await screen.findByPlaceholderText('CUSTOM_PLACEHOLDER'),
    ).toBeInTheDocument();
  });

  it('filters rows by name while typing and restores them when cleared', async () => {
    renderWidget();
    await screen.findByTestId('results-table');

    search('amina');
    expect(screen.queryByText('Abdi Iticha')).not.toBeInTheDocument();
    expect(screen.getByText('Amina Yusuf')).toBeInTheDocument();

    search('');
    expect(screen.getByText('Abdi Iticha')).toBeInTheDocument();
    expect(screen.getByText('Amina Yusuf')).toBeInTheDocument();
  });

  it('filters rows by identifier', async () => {
    renderWidget();
    await screen.findByTestId('results-table');

    search('ABC200004');
    expect(screen.getByText('Abdi Iticha')).toBeInTheDocument();
    expect(screen.queryByText('Amina Yusuf')).not.toBeInTheDocument();
  });

  it('searches the configured searchColumns instead of the defaults', async () => {
    mockGetConfig.mockResolvedValue({ ...config, searchColumns: ['uuid'] });
    renderWidget();
    await screen.findByTestId('results-table');

    search('amina');
    expect(screen.queryByText('Amina Yusuf')).not.toBeInTheDocument();

    search('uuid-2');
    expect(screen.getByText('Amina Yusuf')).toBeInTheDocument();
  });

  it('keeps the Search button disabled until something is typed', async () => {
    renderWidget();
    await screen.findByTestId('results-table');
    expect(screen.getByTestId('api-list-search-button-test-id')).toBeDisabled();
    search('a');
    expect(
      screen.getByTestId('api-list-search-button-test-id'),
    ).not.toBeDisabled();
  });

  it('opens the patient when Enter is pressed with exactly one match', async () => {
    renderWidget();
    await screen.findByTestId('results-table');

    search('amina');
    fireEvent.keyDown(screen.getByTestId('api-list-searchbar-test-id'), {
      key: 'Enter',
    });

    await waitFor(() =>
      expect(mockAssign).toHaveBeenCalledWith('/bahmni-v2/clinical/uuid-2'),
    );
  });

  it('opens the patient when the Search button is clicked with one match', async () => {
    renderWidget();
    await screen.findByTestId('results-table');

    search('ABC200004');
    fireEvent.click(screen.getByTestId('api-list-search-button-test-id'));

    await waitFor(() =>
      expect(mockAssign).toHaveBeenCalledWith('/bahmni-v2/clinical/uuid-1'),
    );
  });

  it('leaves a legacy url as it is when opening the single match', async () => {
    mockGetConfig.mockResolvedValue({
      ...config,
      actions: [
        {
          ...config.actions![0],
          navigationURL:
            '/bahmni/clinical/index.html#/default/patient/{uuid}/dashboard',
        },
      ],
    });
    renderWidget();
    await screen.findByTestId('results-table');

    search('amina');
    fireEvent.keyDown(screen.getByTestId('api-list-searchbar-test-id'), {
      key: 'Enter',
    });

    await waitFor(() =>
      expect(mockAssign).toHaveBeenCalledWith(
        '/bahmni/clinical/index.html#/default/patient/uuid-2/dashboard',
      ),
    );
  });

  it('does not navigate when several rows match', async () => {
    renderWidget();
    await screen.findByTestId('results-table');

    search('ABC');
    fireEvent.keyDown(screen.getByTestId('api-list-searchbar-test-id'), {
      key: 'Enter',
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mockAssign).not.toHaveBeenCalled();
  });

  it('does not navigate when the user lacks the action privilege', async () => {
    mockUserPrivileges = [{ uuid: 'priv-2', name: 'app:registration' }];
    renderWidget();
    await screen.findByTestId('results-table');

    search('amina');
    fireEvent.keyDown(screen.getByTestId('api-list-searchbar-test-id'), {
      key: 'Enter',
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mockAssign).not.toHaveBeenCalled();
  });

  it('shows a config error when the config fails to load', async () => {
    mockGetConfig.mockRejectedValue(new Error('invalid'));
    renderWidget();
    expect(
      await screen.findByTestId('api-list-config-error-test-id'),
    ).toHaveTextContent('API_LIST_CONFIG_ERROR');
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('shows a config error when there is no configUrl', async () => {
    renderWidget({});
    expect(
      await screen.findByTestId('api-list-config-error-test-id'),
    ).toBeInTheDocument();
  });

  it('shows a config error for an unknown placeholder and does not fetch', async () => {
    mockGetConfig.mockResolvedValue({
      ...config,
      params: { location_uuid: '{LocationUuid}' },
    });
    renderWidget();
    expect(
      await screen.findByTestId('api-list-config-error-test-id'),
    ).toHaveTextContent('API_LIST_CONFIG_VALIDATION_UNKNOWN_PLACEHOLDER');
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('shows a config error for an unknown action reference', async () => {
    mockGetConfig.mockResolvedValue({ ...config, actions: undefined });
    renderWidget();
    expect(
      await screen.findByTestId('api-list-config-error-test-id'),
    ).toHaveTextContent('COMMON_SEARCH_CONFIG_VALIDATION_UNKNOWN_ACTION');
  });

  it('waits while the practitioner is loading', async () => {
    mockPractitioner = { practitioner: null, loading: true };
    renderWidget();
    expect(
      await screen.findByTestId('api-list-loading-test-id'),
    ).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('shows a missing value message when a required value is unavailable', async () => {
    mockGetConfig.mockResolvedValue({ ...config, requires: ['providerUuid'] });
    mockPractitioner = { practitioner: null, loading: false };
    renderWidget();
    expect(
      await screen.findByTestId('api-list-missing-value-test-id'),
    ).toHaveTextContent('API_LIST_REQUIRED_VALUE_MISSING');
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('does not fetch an unscoped list when a param placeholder has no value', async () => {
    mockPractitioner = { practitioner: null, loading: false };
    renderWidget();
    expect(
      await screen.findByTestId('api-list-missing-value-test-id'),
    ).toHaveTextContent('API_LIST_REQUIRED_VALUE_MISSING');
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('fetches without the param when the config lists its placeholder as optional', async () => {
    mockGetConfig.mockResolvedValue({ ...config, optional: ['providerUuid'] });
    mockPractitioner = { practitioner: null, loading: false };
    renderWidget();
    await screen.findByTestId('results-table');
    expect(mockGet).toHaveBeenCalledWith('/openmrs/ws/rest/v1/bahmnicore/sql', {
      params: {
        q: 'emrapi.sqlSearch.activePatientsByProvider',
        v: 'full',
        location_uuid: 'loc-1',
      },
    });
  });

  it('shows an error when the list request fails', async () => {
    mockGet.mockRejectedValue(new Error('500'));
    renderWidget();
    expect(
      await screen.findByTestId('api-list-error-test-id'),
    ).toHaveTextContent('API_LIST_API_ERROR_MESSAGE');
  });

  describe('refreshing the list', () => {
    const refetch = () =>
      act(async () => {
        await queryClient.refetchQueries({ queryKey: ['apiList'] });
      });

    it('keeps the loaded list on screen and warns when a refresh fails', async () => {
      renderWidget();
      await screen.findByTestId('results-table');

      mockGet.mockRejectedValue(new Error('500'));
      await refetch();

      expect(
        await screen.findByTestId('api-list-refresh-error-test-id'),
      ).toHaveTextContent('API_LIST_REFRESH_ERROR_MESSAGE');
      expect(screen.getByTestId('results-table')).toBeInTheDocument();
      expect(screen.getByText('Amina Yusuf')).toBeInTheDocument();
      expect(
        screen.queryByTestId('api-list-error-test-id'),
      ).not.toBeInTheDocument();
    });

    it('clears the warning once a later refresh succeeds', async () => {
      renderWidget();
      await screen.findByTestId('results-table');

      mockGet.mockRejectedValue(new Error('500'));
      await refetch();
      await screen.findByTestId('api-list-refresh-error-test-id');

      mockGet.mockResolvedValue(rows);
      await refetch();
      await waitFor(() =>
        expect(
          screen.queryByTestId('api-list-refresh-error-test-id'),
        ).not.toBeInTheDocument(),
      );
      expect(screen.getByTestId('results-table')).toBeInTheDocument();
    });

    it('fetches again when the widget is mounted again, even if the app caches queries for minutes', async () => {
      queryClient = new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            staleTime: 5 * 60 * 1000,
            refetchOnMount: false,
          },
        },
      });
      const first = renderWidget();
      await screen.findByTestId('results-table');
      first.unmount();
      expect(mockGet).toHaveBeenCalledTimes(1);

      renderWidget();
      await screen.findByTestId('results-table');
      await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
    });
  });

  it('reads rows from the response using the configured rows expression', async () => {
    mockGetConfig.mockResolvedValue({
      ...config,
      response: { rows: 'entry.resource' },
    });
    mockGet.mockResolvedValue({
      entry: [{ resource: rows[0] }, { resource: rows[1] }],
    });
    renderWidget();
    await screen.findByTestId('results-table');
    expect(screen.getByText('Amina Yusuf')).toBeInTheDocument();
  });
});
