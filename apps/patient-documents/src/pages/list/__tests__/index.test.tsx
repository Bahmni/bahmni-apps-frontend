import * as services from '@bahmni/services';
import { NotificationProvider, useUserPrivilege } from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { usePatientDocumentsConfig } from '../../../providers/patientDocumentsConfig';
import PatientDocumentsQueue from '../index';
import {
  mockOrderedSearchExtensions,
  mockOtherExtension,
  mockPrivilegedSearchExtension,
  mockSearchExtension,
} from './__mocks__/listMocks';

expect.extend(toHaveNoViolations);

jest.mock('../constants', () => ({
  EXTENSION_HANDLERS: {
    'org.bahmni.documentUpload.v2.search': ({
      extensions,
    }: {
      extensions: { id: string }[];
    }) => (
      <div
        data-testid="mock-search-handler-test-id"
        data-extension-ids={extensions.map((e) => e.id).join(',')}
      />
    ),
  },
}));

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useUserPrivilege: jest.fn(),
  UserGlobalAction: () => <div data-testid="user-global-action-test-id" />,
}));

jest.mock('../../../providers/patientDocumentsConfig');

const mockUseConfig = usePatientDocumentsConfig as jest.MockedFunction<
  typeof usePatientDocumentsConfig
>;

const mockUseUserPrivilege = useUserPrivilege as jest.MockedFunction<
  typeof useUserPrivilege
>;

describe('PatientDocumentsQueue', () => {
  let queryClient: QueryClient;

  const renderPage = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <NotificationProvider>
          <PatientDocumentsQueue />
        </NotificationProvider>
      </QueryClientProvider>,
    );

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    jest.clearAllMocks();
    mockUseUserPrivilege.mockReturnValue({
      userPrivileges: [{ uuid: 'priv-1', name: 'app:patient-documents' }],
      isLoading: false,
      error: null,
      setUserPrivileges: jest.fn(),
      setIsLoading: jest.fn(),
      setError: jest.fn(),
    });
    mockUseConfig.mockReturnValue({
      patientDocumentsConfig: { extensions: [] } as any,
      isLoading: false,
      error: null,
    });
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('shows the user menu at the top right of the header', () => {
    renderPage();
    const headerBar = screen.getByTestId('header-global-bar');
    expect(headerBar).toContainElement(
      screen.getByTestId('user-global-action-test-id'),
    );
  });

  it('renders breadcrumb navigation', () => {
    renderPage();
    const homeLink = screen.getByRole('link', {
      name: /PATIENT_DOCUMENTS_BREADCRUMB_HOME/i,
    });
    expect(homeLink).toHaveAttribute('href', services.BAHMNI_HOME_PATH);
    expect(
      screen.getByText('PATIENT_DOCUMENTS_BREADCRUMB_SEARCH'),
    ).toBeInTheDocument();
  });

  it('renders extension handler container when a registered extension is configured', () => {
    mockUseConfig.mockReturnValue({
      patientDocumentsConfig: { extensions: [mockSearchExtension] } as any,
      isLoading: false,
      error: null,
    });
    renderPage();
    expect(
      screen.getByTestId('org.bahmni.documentUpload.v2.search-test-id'),
    ).toBeInTheDocument();
  });

  it.each([
    {
      description: 'extensions array is empty',
      patientDocumentsConfig: { extensions: [] },
      userPrivileges: [{ uuid: 'priv-1', name: 'app:patient-documents' }],
    },
    {
      description: 'patientDocumentsConfig has no extensions property',
      patientDocumentsConfig: {},
      userPrivileges: [{ uuid: 'priv-1', name: 'app:patient-documents' }],
    },
    {
      description: 'user lacks required privilege',
      patientDocumentsConfig: { extensions: [mockPrivilegedSearchExtension] },
      userPrivileges: [{ uuid: 'priv-2', name: 'app:admin' }],
    },
    {
      description: 'extension point has no registered handler',
      patientDocumentsConfig: { extensions: [mockOtherExtension] },
      userPrivileges: [{ uuid: 'priv-1', name: 'app:patient-documents' }],
    },
  ])(
    'shows no extensions configured message when $description',
    ({ patientDocumentsConfig, userPrivileges }) => {
      mockUseUserPrivilege.mockReturnValue({
        userPrivileges,
        isLoading: false,
        error: null,
        setUserPrivileges: jest.fn(),
        setIsLoading: jest.fn(),
        setError: jest.fn(),
      });
      mockUseConfig.mockReturnValue({
        patientDocumentsConfig: patientDocumentsConfig as any,
        isLoading: false,
        error: null,
      });
      renderPage();
      expect(
        screen.getByTestId('no-extensions-configured-test-id'),
      ).toBeInTheDocument();
    },
  );

  it('passes extensions to the handler sorted by order, unordered ones last', async () => {
    mockUseConfig.mockReturnValue({
      patientDocumentsConfig: {
        extensions: mockOrderedSearchExtensions,
      } as any,
      isLoading: false,
      error: null,
    });
    renderPage();
    const handler = await screen.findByTestId('mock-search-handler-test-id');
    expect(handler).toHaveAttribute(
      'data-extension-ids',
      'ext-order-1,ext-order-2,ext-order-3,ext-no-order',
    );
  });

  describe('Accessibility', () => {
    it('has no accessibility violations', async () => {
      const { container } = renderPage();
      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe('Snapshot', () => {
    it('matches snapshot', () => {
      const { container } = renderPage();
      expect(container.firstChild).toMatchSnapshot();
    });
  });
});
