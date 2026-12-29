import { get, getConfig, getUserLoginLocation } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Ajv2019 from 'ajv/dist/2019';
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
  view: 'table',
  url: '/openmrs/ws/rest/v1/bahmnicore/sql',
  params: {
    q: 'emrapi.sqlSearch.activePatients',
    location_uuid: '{locationUuid}',
  },
  pageSize: 2,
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

const privilegeContext = {
  userPrivileges: [{ uuid: 'priv-1', name: 'app:clinical' }],
  setUserPrivileges: jest.fn(),
  isLoading: false,
  setIsLoading: jest.fn(),
  error: null,
  setError: jest.fn(),
};

const rows = [
  { uuid: 'uuid-z', name: 'Zed Zulu', identifier: 'ABC3' },
  { uuid: 'uuid-a', name: 'Abdi Iticha', identifier: 'ABC1' },
  { uuid: 'uuid-m', name: 'Amina Yusuf', identifier: 'ABC2' },
];

describe('ApiListWidget with the real results table', () => {
  let queryClient: QueryClient;

  const names = () =>
    screen
      .getAllByRole('link')
      .map((link) => link.textContent)
      .filter(Boolean);

  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    (getUserLoginLocation as jest.Mock).mockReturnValue({
      uuid: 'loc-1',
      name: 'OPD',
    });
    // Same schema compile and validation as the real getConfig
    (getConfig as jest.Mock).mockImplementation(
      async (_url: string, schema: Record<string, unknown>) => {
        if (!new Ajv2019().compile(schema)(config)) {
          throw new Error('VALIDATION_FAILED');
        }
        return config;
      },
    );
    (get as jest.Mock).mockResolvedValue(rows);
    render(
      <UserPrivilegeContext.Provider value={privilegeContext}>
        <QueryClientProvider client={queryClient}>
          <ApiListWidget extensionParams={{ configUrl: '/c.json' }} />
        </QueryClientProvider>
      </UserPrivilegeContext.Provider>,
    );
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('renders the declared columns and a link to the clinical patient page', async () => {
    const link = await screen.findByRole('link', { name: 'Zed Zulu' });
    expect(link).toHaveAttribute('href', '/bahmni-v2/clinical/uuid-z');
    expect(screen.getByText('PATIENT_QUEUE_COLUMN_NAME')).toBeInTheDocument();
    expect(
      screen.getByText('PATIENT_QUEUE_COLUMN_IDENTIFIER'),
    ).toBeInTheDocument();
    expect(screen.getByText('ABC3')).toBeInTheDocument();
  });

  it('sorts ascending on the first click and descending on the second', async () => {
    await screen.findByRole('link', { name: 'Zed Zulu' });
    const header = screen.getByText('PATIENT_QUEUE_COLUMN_NAME');

    fireEvent.click(header);
    await waitFor(() =>
      expect(names()).toEqual(['Abdi Iticha', 'Amina Yusuf']),
    );

    fireEvent.click(header);
    await waitFor(() => expect(names()).toEqual(['Zed Zulu', 'Amina Yusuf']));
  });

  it('paginates by the configured page size', async () => {
    await screen.findByRole('link', { name: 'Zed Zulu' });
    expect(names()).toHaveLength(2);
    expect(
      screen.getByText('COMMON_SEARCH_PAGINATION_ITEMS_PER_PAGE'),
    ).toBeInTheDocument();
  });

  it('narrows the table to the typed name and restores it when cleared', async () => {
    await screen.findByRole('link', { name: 'Zed Zulu' });
    const input = screen.getByTestId('api-list-searchbar-test-id');

    fireEvent.change(input, { target: { value: 'amina' } });
    await waitFor(() => expect(names()).toEqual(['Amina Yusuf']));

    fireEvent.change(input, { target: { value: '' } });
    await waitFor(() => expect(names()).toHaveLength(2));
  });

  it('shows the empty message when nothing matches', async () => {
    await screen.findByRole('link', { name: 'Zed Zulu' });
    fireEvent.change(screen.getByTestId('api-list-searchbar-test-id'), {
      target: { value: 'nobody' },
    });
    expect(await screen.findByText('API_LIST_NO_RESULTS')).toBeInTheDocument();
  });
});
