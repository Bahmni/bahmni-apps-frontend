import {
  getCancellationRecord,
  getCategoryUuidFromOrderTypes,
  getLabInvestigationsBundle,
  DEFAULT_DATE_FORMAT_STORAGE_KEY,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Bundle, ServiceRequest } from 'fhir/r4';
import { MemoryRouter, Route, Routes } from 'react-router';

import { useNotification } from '../../notification';
import LabInvestigation from '../LabInvestigation';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getCategoryUuidFromOrderTypes: jest.fn(),
  getLabInvestigationsBundle: jest.fn(),
  getCancellationRecord: jest.fn(),
}));

jest.mock('../../notification', () => ({
  useNotification: jest.fn(),
}));

const mockGetCategoryUuidFromOrderTypes =
  getCategoryUuidFromOrderTypes as jest.MockedFunction<
    typeof getCategoryUuidFromOrderTypes
  >;
const mockGetLabTestBundle = getLabInvestigationsBundle as jest.MockedFunction<
  typeof getLabInvestigationsBundle
>;
const mockUseNotification = useNotification as jest.MockedFunction<
  typeof useNotification
>;
const mockGetCancellationRecord = getCancellationRecord as jest.MockedFunction<
  typeof getCancellationRecord
>;

const createMockBundle = (
  serviceRequests: ServiceRequest[],
): Bundle<ServiceRequest> => ({
  resourceType: 'Bundle',
  type: 'searchset',
  entry: serviceRequests.map((resource) => ({
    resource,
  })),
});

const createMockServiceRequest = (
  overrides: Partial<ServiceRequest> = {},
): ServiceRequest => ({
  resourceType: 'ServiceRequest',
  id: 'lab-test-1',
  status: 'active',
  intent: 'order',
  subject: { reference: 'Patient/test-patient-uuid' },
  code: { text: 'Complete Blood Count' },
  priority: 'routine',
  requester: { display: 'Dr. John Doe' },
  occurrencePeriod: { start: '2025-03-25T06:48:32.000+00:00' },
  extension: [
    {
      url: 'http://fhir.bahmni.org/ext/lab-order-concept-type',
      valueString: 'Panel',
    },
  ],
  ...overrides,
});

// Mock FHIR ServiceRequest data
const mockServiceRequests: ServiceRequest[] = [
  createMockServiceRequest({
    id: 'lab-test-1',
    code: { text: 'Complete Blood Count' },
  }),
  createMockServiceRequest({
    id: 'lab-test-2',
    code: { text: 'Lipid Panel' },
    priority: 'stat',
    requester: { display: 'Dr. Jane Smith' },
  }),
  createMockServiceRequest({
    id: 'lab-test-3',
    code: { text: 'Glucose Test' },
    occurrencePeriod: { start: '2025-03-24T06:48:32.000+00:00' },
  }),
];

const renderLabInvestigations = (
  config = { orderType: 'Lab Order' },
  patientUuid = 'test-patient-uuid',
) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 0,
        gcTime: 0,
      },
    },
  });

  return render(
    <MemoryRouter initialEntries={[`/patient/${patientUuid}`]}>
      <Routes>
        <Route
          path="/patient/:patientUuid"
          element={
            <QueryClientProvider client={queryClient}>
              <LabInvestigation config={config} />
            </QueryClientProvider>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
};

const setupDefaultMocks = (
  bundle: Bundle<ServiceRequest> = createMockBundle(mockServiceRequests),
  mockAddNotification = jest.fn(),
) => {
  mockUseNotification.mockReturnValue({
    addNotification: mockAddNotification,
    notifications: [],
    removeNotification: jest.fn(),
    clearAllNotifications: jest.fn(),
  });

  mockGetCategoryUuidFromOrderTypes.mockResolvedValue('lab-order-type-uuid');
  mockGetLabTestBundle.mockResolvedValue(bundle);
};

const expandButton = (orderId: string) =>
  within(screen.getByTestId(`table-row-${orderId}`)).getByRole('button', {
    name: 'Expand current row',
  });

describe('LabInvestigation Integration Tests', () => {
  const mockAddNotification = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    setupDefaultMocks(
      createMockBundle(mockServiceRequests),
      mockAddNotification,
    );
    mockGetCancellationRecord.mockResolvedValue(undefined);
    localStorage.setItem(DEFAULT_DATE_FORMAT_STORAGE_KEY, 'dd/MM/yyyy');
  });

  afterEach(() => {
    jest.clearAllTimers();
  });

  it('displays lab results after successful API call', async () => {
    renderLabInvestigations();

    await waitFor(() => {
      expect(screen.getByText('25/03/2025')).toBeInTheDocument();
      expect(screen.getByText('24/03/2025')).toBeInTheDocument();
    });

    expect(screen.getByText('Complete Blood Count')).toBeInTheDocument();
    expect(screen.getByText('Lipid Panel')).toBeInTheDocument();
    expect(screen.getByText('Glucose Test')).toBeInTheDocument();

    expect(screen.getAllByText('Dr. John Doe')).toHaveLength(2);
    expect(screen.getByText('Dr. Jane Smith')).toBeInTheDocument();
  });

  it('shows loading state during API call', async () => {
    mockGetLabTestBundle.mockImplementation(
      () => new Promise(() => {}), // Never resolves
    );

    renderLabInvestigations();

    expect(screen.getByTestId('lab-skeleton')).toBeInTheDocument();
  });

  it('displays error message when API call fails', async () => {
    mockGetLabTestBundle.mockRejectedValue(new Error('Failed to fetch'));

    renderLabInvestigations();

    await waitFor(() => {
      expect(screen.getByText('LAB_TEST_ERROR_LOADING')).toBeInTheDocument();
    });
    expect(screen.queryByText('Complete Blood Count')).not.toBeInTheDocument();
  });

  it('shows empty state when no lab tests are returned', async () => {
    mockGetLabTestBundle.mockResolvedValue(createMockBundle([]));

    renderLabInvestigations();

    await waitFor(() => {
      expect(screen.getByText('LAB_TEST_UNAVAILABLE')).toBeInTheDocument();
    });
    expect(screen.queryByText('Complete Blood Count')).not.toBeInTheDocument();
  });

  it('handles accordion interaction correctly', async () => {
    renderLabInvestigations();

    await waitFor(() => {
      expect(screen.getByText('25/03/2025')).toBeInTheDocument();
    });

    const firstAccordionButton = screen.getByRole('button', {
      name: /25\/03\/2025/i,
    });
    const secondAccordionButton = screen.getByRole('button', {
      name: /24\/03\/2025/i,
    });

    // First accordion should be open by default
    expect(firstAccordionButton).toHaveAttribute('aria-expanded', 'true');
    expect(secondAccordionButton).toHaveAttribute('aria-expanded', 'false');
  });

  it('displays priority information correctly', async () => {
    renderLabInvestigations();

    await waitFor(() => {
      expect(screen.getByText('25/03/2025')).toBeInTheDocument();
    });

    // Check for STAT priority (urgent) test
    const lipidPanelElements = screen.getAllByText('Lipid Panel');
    expect(lipidPanelElements).toHaveLength(1);

    // Other tests should be routine (no special priority indicator)
    expect(screen.getByText('Complete Blood Count')).toBeInTheDocument();
    expect(screen.getByText('Glucose Test')).toBeInTheDocument();
  });

  it('renders tests in correct priority order within date groups', async () => {
    renderLabInvestigations();

    await waitFor(() => {
      expect(screen.getByText('25/03/2025')).toBeInTheDocument();
    });

    // The component should render urgent tests before routine tests within each date group
    const testElements = screen.getAllByText(
      /Complete Blood Count|Lipid Panel/,
    );
    expect(testElements).toHaveLength(2);
  });

  it('displays pending results message for an expanded test without results', async () => {
    const user = userEvent.setup();
    renderLabInvestigations();

    await waitFor(() => {
      expect(screen.getByText('25/03/2025')).toBeInTheDocument();
    });
    expect(
      screen.queryByText('LAB_TEST_RESULTS_PENDING ....'),
    ).not.toBeInTheDocument();

    await user.click(expandButton('lab-test-1'));

    expect(
      await screen.findByText('LAB_TEST_RESULTS_PENDING ....'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('LAB_TEST_RESULTS_PENDING ....')).toHaveLength(
      1,
    );
  });

  it('handles API errors gracefully', async () => {
    mockGetLabTestBundle.mockRejectedValue(new Error('Failed to fetch'));

    renderLabInvestigations();

    await waitFor(() => {
      expect(screen.getByText('LAB_TEST_ERROR_LOADING')).toBeInTheDocument();
    });
  });

  it('displays multiple duplicate investigations with the same name on the same date', async () => {
    const duplicateRequests = [
      createMockServiceRequest({
        id: 'lab-test-dup-1',
        code: { text: 'Complete Blood Count' },
      }),
      createMockServiceRequest({
        id: 'lab-test-dup-2',
        code: { text: 'Complete Blood Count' },
      }),
    ];

    mockGetLabTestBundle.mockResolvedValue(createMockBundle(duplicateRequests));

    renderLabInvestigations();

    await waitFor(() => {
      expect(screen.getByText('25/03/2025')).toBeInTheDocument();
    });

    // Both duplicate investigations should be rendered
    const completeCbcElements = screen.getAllByText('Complete Blood Count');
    expect(completeCbcElements).toHaveLength(2);
  });

  it('responds to patient UUID changes', async () => {
    renderLabInvestigations();

    await waitFor(() => {
      expect(screen.getByText('25/03/2025')).toBeInTheDocument();
    });

    mockGetLabTestBundle.mockResolvedValue(createMockBundle([]));

    renderLabInvestigations(
      { orderType: 'Lab Order' },
      'different-patient-uuid',
    );

    await waitFor(() => {
      expect(screen.getByText('LAB_TEST_UNAVAILABLE')).toBeInTheDocument();
    });
  });

  describe('cancelled orders', () => {
    const cancelledOrder = () =>
      createMockServiceRequest({
        id: 'lab-test-1',
        status: 'revoked',
        code: { text: 'Complete Blood Count' },
      });
    const cancellationRecord = () =>
      createMockServiceRequest({
        id: 'cancel-record',
        status: 'completed',
        code: { text: 'Cancellation record' },
        replaces: [{ reference: 'ServiceRequest/lab-test-1' }],
        reasonCode: [{ text: 'Order got cancelled' }],
        requester: { display: 'Sarah Johnson' },
        authoredOn: '2025-03-26T09:00:00+00:00',
      });

    const tooltipLines = (orderId: string) =>
      Array.from(
        screen.getByTestId(`${orderId}-cancellation-details`).children,
      ).map((line) => line.textContent);

    it('keeps the cancelled order, drops its cancellation record and shows Cancelled instead of results pending', async () => {
      const user = userEvent.setup();
      setupDefaultMocks(
        createMockBundle([cancelledOrder(), cancellationRecord()]),
      );

      renderLabInvestigations();

      expect(
        await screen.findByText('Complete Blood Count'),
      ).toBeInTheDocument();
      expect(screen.queryByText('Cancellation record')).not.toBeInTheDocument();
      expect(screen.getAllByText('REVOKED_STATUS')).toHaveLength(1);

      await user.click(expandButton('lab-test-1'));

      expect(screen.getAllByText('REVOKED_STATUS')).toHaveLength(2);
      expect(
        screen.queryByText('LAB_TEST_RESULTS_PENDING ....'),
      ).not.toBeInTheDocument();
    });

    it('shows the reason, who cancelled and when from the cancellation record in the list, without fetching it', async () => {
      setupDefaultMocks(
        createMockBundle([cancelledOrder(), cancellationRecord()]),
      );

      renderLabInvestigations();

      await screen.findByTestId('lab-test-1-cancellation-tooltip');
      const lines = tooltipLines('lab-test-1');
      expect(lines).toEqual([
        'ORDER_CANCELLATION_NOTE',
        'Order got cancelled',
        expect.stringMatching(/ORDER_CANCELLED_BY Sarah Johnson$/),
      ]);
      expect(lines[2]).toMatch(/^26\/03\/2025/);
      expect(mockGetCancellationRecord).not.toHaveBeenCalled();
    });

    it('fetches the cancellation record when it is not in the list', async () => {
      setupDefaultMocks(createMockBundle([cancelledOrder()]));
      mockGetCancellationRecord.mockResolvedValue(cancellationRecord());

      renderLabInvestigations();

      await screen.findByTestId('lab-test-1-cancellation-tooltip');
      expect(mockGetCancellationRecord).toHaveBeenCalledWith('lab-test-1');
      expect(tooltipLines('lab-test-1')[1]).toBe('Order got cancelled');
    });

    it('shows Cancelled without a tooltip when there is no cancellation record at all', async () => {
      setupDefaultMocks(createMockBundle([cancelledOrder()]));

      renderLabInvestigations();

      expect(await screen.findByText('REVOKED_STATUS')).toBeInTheDocument();
      await waitFor(() =>
        expect(mockGetCancellationRecord).toHaveBeenCalledWith('lab-test-1'),
      );
      expect(
        screen.queryByTestId('lab-test-1-cancellation-tooltip'),
      ).not.toBeInTheDocument();
    });

    it('only marks the cancelled test and still shows results pending for the others', async () => {
      const user = userEvent.setup();
      setupDefaultMocks(
        createMockBundle([
          cancelledOrder(),
          cancellationRecord(),
          createMockServiceRequest({
            id: 'lab-test-2',
            code: { text: 'Lipid Panel' },
          }),
        ]),
      );

      renderLabInvestigations();

      expect(await screen.findByText('Lipid Panel')).toBeInTheDocument();
      expect(screen.getAllByText('REVOKED_STATUS')).toHaveLength(1);

      await user.click(expandButton('lab-test-2'));

      expect(
        await screen.findByText('LAB_TEST_RESULTS_PENDING ....'),
      ).toBeInTheDocument();
      expect(screen.getAllByText('REVOKED_STATUS')).toHaveLength(1);
      expect(mockGetCancellationRecord).not.toHaveBeenCalled();
    });
  });
});
