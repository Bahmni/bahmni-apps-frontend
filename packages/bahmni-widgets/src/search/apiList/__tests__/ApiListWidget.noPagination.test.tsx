import { get, getConfig, getUserLoginLocation } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { UserPrivilegeContext } from '../../../userPrivileges/UserPrivilegeContext';
import ApiListWidget from '../ApiListWidget';
import { ApiListConfig } from '../models';

jest.mock('../../../activePractitioner', () => ({
  useActivePractitioner: () => ({
    practitioner: { uuid: 'prov-1' },
    loading: false,
  }),
}));

jest.mock('../../../hooks/usePatientUUID', () => ({
  usePatientUUID: () => null,
}));

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getConfig: jest.fn(),
  get: jest.fn(),
  getUserLoginLocation: jest.fn(),
  useTranslation: () => ({ t: (key: string) => key }),
}));

const config: ApiListConfig = {
  url: '/openmrs/ws/rest/v1/bahmnicore/sql',
  resultFields: [
    {
      translationKey: 'PATIENT_QUEUE_COLUMN_NAME',
      expression: 'name',
      action: 'openPatient',
    },
  ],
  actions: [
    {
      key: 'openPatient',
      type: 'navigate',
      navigationURL: '/bahmni-v2/clinical/{uuid}',
    },
  ],
};

const privilegeContext = {
  userPrivileges: [{ uuid: 'priv-1', name: 'app:clinical' }],
  setUserPrivileges: jest.fn(),
  isLoading: false,
  setIsLoading: jest.fn(),
  error: null,
  setError: jest.fn(),
};

const rows = Array.from({ length: 25 }, (_, index) => ({
  uuid: `uuid-${index}`,
  name: `Patient ${index}`,
  identifier: `ABC${index}`,
}));

describe('ApiListWidget without a page size', () => {
  let queryClient: QueryClient;

  const renderWidget = (listConfig: ApiListConfig) => {
    (getConfig as jest.Mock).mockResolvedValue(listConfig);
    return render(
      <UserPrivilegeContext.Provider value={privilegeContext}>
        <QueryClientProvider client={queryClient}>
          <ApiListWidget extensionParams={{ configUrl: '/c.json' }} />
        </QueryClientProvider>
      </UserPrivilegeContext.Provider>,
    );
  };

  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    (getUserLoginLocation as jest.Mock).mockReturnValue({
      uuid: 'loc-1',
      name: 'OPD',
    });
    (get as jest.Mock).mockResolvedValue(rows);
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('shows every row and no pagination', async () => {
    renderWidget(config);

    expect(await screen.findAllByRole('link')).toHaveLength(25);
    expect(
      screen.queryByText('COMMON_SEARCH_PAGINATION_ITEMS_PER_PAGE'),
    ).not.toBeInTheDocument();
  });

  it('still paginates when a page size is configured', async () => {
    renderWidget({ ...config, pageSize: 10 });

    expect(await screen.findAllByRole('link')).toHaveLength(10);
    expect(
      screen.getByText('COMMON_SEARCH_PAGINATION_ITEMS_PER_PAGE'),
    ).toBeInTheDocument();
  });
});
