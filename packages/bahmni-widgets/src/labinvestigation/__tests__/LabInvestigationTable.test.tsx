import {
  useTranslation,
  getCategoryUuidFromOrderTypes,
  getLabInvestigationsBundle,
  getDiagnosticReports,
  getDiagnosticReportBundle,
  useSubscribeConsultationSaved,
  formatDateTime,
  dispatchConsultationStart,
  getCancellationRecord,
  type UserPrivilege,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Bundle, ServiceRequest, DiagnosticReport } from 'fhir/r4';

import { usePatientUUID } from '../../hooks/usePatientUUID';
import { useNotification } from '../../notification';
import { UserPrivilegeContext } from '../../userPrivileges/UserPrivilegeContext';
import LabInvestigationTable from '../LabInvestigationTable';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: jest.fn(),
  getCategoryUuidFromOrderTypes: jest.fn(),
  getLabInvestigationsBundle: jest.fn(),
  getDiagnosticReports: jest.fn(),
  getDiagnosticReportBundle: jest.fn(),
  getCancellationRecord: jest.fn(),
  useSubscribeConsultationSaved: jest.fn(),
  formatDateTime: jest.fn(),
  dispatchConsultationStart: jest.fn(),
}));

jest.mock('react-router', () => ({
  useParams: jest.fn(),
}));

jest.mock('../../notification', () => ({
  useNotification: jest.fn(),
}));

jest.mock('../../hooks/usePatientUUID', () => ({
  usePatientUUID: jest.fn(),
}));

const mockUseTranslation = useTranslation as jest.MockedFunction<
  typeof useTranslation
>;

const mockGetCategoryUuidFromOrderTypes =
  getCategoryUuidFromOrderTypes as jest.MockedFunction<
    typeof getCategoryUuidFromOrderTypes
  >;
const mockGetLabInvestigationsBundle =
  getLabInvestigationsBundle as jest.MockedFunction<
    typeof getLabInvestigationsBundle
  >;
const mockGetDiagnosticReports = getDiagnosticReports as jest.MockedFunction<
  typeof getDiagnosticReports
>;
const mockGetDiagnosticReportBundle =
  getDiagnosticReportBundle as jest.MockedFunction<
    typeof getDiagnosticReportBundle
  >;
const mockUseNotification = useNotification as jest.MockedFunction<
  typeof useNotification
>;
const mockUsePatientUUID = usePatientUUID as jest.MockedFunction<
  typeof usePatientUUID
>;
const mockUseSubscribeConsultationSaved =
  useSubscribeConsultationSaved as jest.MockedFunction<
    typeof useSubscribeConsultationSaved
  >;
const mockFormatDateTime = formatDateTime as jest.MockedFunction<
  typeof formatDateTime
>;
const mockGetCancellationRecord = getCancellationRecord as jest.MockedFunction<
  typeof getCancellationRecord
>;

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 0,
        gcTime: 0,
      },
    },
  });

const renderLabInvestigations = (
  config: Record<string, unknown> = { orderType: 'Lab Order' },
  encounterUuids?: string[],
  episodeOfCareUuids?: string[],
) => {
  return (
    <QueryClientProvider client={createQueryClient()}>
      <LabInvestigationTable
        config={config}
        encounterUuids={encounterUuids}
        episodeOfCareUuids={episodeOfCareUuids}
      />
    </QueryClientProvider>
  );
};

const createMockBundle = (
  resources: ServiceRequest[],
): Bundle<ServiceRequest> => ({
  resourceType: 'Bundle',
  type: 'searchset',
  entry: resources.map((resource) => ({
    resource,
  })),
});

const mockServiceRequests: ServiceRequest[] = [
  {
    resourceType: 'ServiceRequest',
    id: 'test-1',
    status: 'active',
    intent: 'order',
    subject: { reference: 'Patient/patient-123' },
    code: { text: 'Complete Blood Count' },
    priority: 'routine',
    requester: { display: 'Dr. Smith' },
    occurrencePeriod: { start: '2025-05-08T12:44:24+00:00' },
    extension: [
      {
        url: 'http://fhir.bahmni.org/ext/lab-order-concept-type',
        valueString: 'Panel',
      },
    ],
  },
  {
    resourceType: 'ServiceRequest',
    id: 'test-2',
    status: 'active',
    intent: 'order',
    subject: { reference: 'Patient/patient-123' },
    code: { text: 'Lipid Panel' },
    priority: 'stat',
    requester: { display: 'Dr. Johnson' },
    occurrencePeriod: { start: '2025-04-09T13:21:22+00:00' },
    extension: [
      {
        url: 'http://fhir.bahmni.org/ext/lab-order-concept-type',
        valueString: 'Panel',
      },
    ],
  },
  {
    resourceType: 'ServiceRequest',
    id: 'test-3',
    status: 'active',
    intent: 'order',
    subject: { reference: 'Patient/patient-123' },
    code: { text: 'Liver Function' },
    priority: 'routine',
    requester: { display: 'Dr. Williams' },
    occurrencePeriod: { start: '2025-04-09T13:21:22+00:00' },
  },
];

const translations: Record<string, string> = {
  LAB_TEST_ERROR_LOADING: 'Error loading lab tests',
  LAB_TEST_LOADING: 'Loading lab tests...',
  LAB_TEST_UNAVAILABLE: 'No lab investigations recorded',
  ERROR_DEFAULT_TITLE: 'Error',
};

const setupDefaultMocks = (
  bundle: Bundle<ServiceRequest> = createMockBundle(mockServiceRequests),
) => {
  mockUseTranslation.mockReturnValue({
    t: (key: string) => translations[key] || key,
  } as any);
  mockUsePatientUUID.mockReturnValue('patient-123');
  mockUseNotification.mockReturnValue({
    addNotification: jest.fn(),
    notifications: [],
    removeNotification: jest.fn(),
    clearAllNotifications: jest.fn(),
  });
  mockGetCategoryUuidFromOrderTypes.mockResolvedValue('lab-order-type-uuid');
  mockGetLabInvestigationsBundle.mockResolvedValue(bundle);
  mockGetDiagnosticReports.mockResolvedValue({
    resourceType: 'Bundle',
    type: 'searchset',
    entry: [],
  });
  mockGetDiagnosticReportBundle.mockResolvedValue({
    resourceType: 'Bundle',
    type: 'searchset',
    entry: [],
  });
  mockUseSubscribeConsultationSaved.mockImplementation(() => {});
  mockGetCancellationRecord.mockResolvedValue(undefined);
  mockFormatDateTime.mockImplementation((date, _t, withTime) => ({
    formattedResult: withTime
      ? String(date)
      : String(date).startsWith('2025-05-08')
        ? '05/08/2025'
        : '04/09/2025',
  }));
};

describe('LabInvestigationTable', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setupDefaultMocks();
  });

  it('renders loading state with message', async () => {
    mockGetLabInvestigationsBundle.mockImplementation(
      () => new Promise(() => {}), // Never resolves
    );

    render(renderLabInvestigations());

    expect(screen.getByTestId('lab-skeleton')).toBeInTheDocument();
  });

  it('renders lab tests grouped by date', async () => {
    mockFormatDateTime
      .mockReturnValueOnce({ formattedResult: '05/08/2025' })
      .mockReturnValueOnce({ formattedResult: '04/09/2025' })
      .mockReturnValueOnce({ formattedResult: '04/09/2025' });

    render(renderLabInvestigations());
    await waitForDate();

    expect(screen.getByText(/04\/09\/2025/i)).toBeInTheDocument();
    expect(screen.getByText('Complete Blood Count')).toBeInTheDocument();
    expect(screen.getByText('Lipid Panel')).toBeInTheDocument();
    expect(screen.getByText('Liver Function')).toBeInTheDocument();
  });

  it('renders the order name, results, ordered by, ordered on and status columns without an actions column when there are no actions', async () => {
    render(renderLabInvestigations());
    await waitForDate();

    expect(screen.getAllByText('SERVICE_REQUEST_TEST_NAME')).not.toHaveLength(
      0,
    );
    expect(screen.getAllByText('LAB_TEST_RESULT')).not.toHaveLength(0);
    expect(screen.getAllByText('SERVICE_REQUEST_ORDERED_BY')).not.toHaveLength(
      0,
    );
    expect(screen.getAllByText('SERVICE_REQUEST_ORDERED_ON')).not.toHaveLength(
      0,
    );
    expect(
      screen.getAllByText('SERVICE_REQUEST_ORDERED_STATUS'),
    ).not.toHaveLength(0);
    expect(screen.queryByText('ACTIONS')).not.toBeInTheDocument();
  });

  it('shows results pending only once the row is expanded', async () => {
    const user = userEvent.setup();
    render(renderLabInvestigations());
    await waitForDate();

    expect(
      screen.queryByText('LAB_TEST_RESULTS_PENDING ....'),
    ).not.toBeInTheDocument();

    await user.click(
      within(screen.getByTestId('table-row-test-1')).getByRole('button', {
        name: 'Expand current row',
      }),
    );

    expect(
      await screen.findByText('LAB_TEST_RESULTS_PENDING ....'),
    ).toBeInTheDocument();
  });

  it('renders empty state message when no lab tests', async () => {
    setupDefaultMocks(createMockBundle([]));
    render(renderLabInvestigations());

    await waitFor(() => {
      expect(
        screen.getByText('No lab investigations recorded'),
      ).toBeInTheDocument();
    });
  });

  it('renders error message when hasError is true', async () => {
    setupDefaultMocks(createMockBundle([]));
    mockGetLabInvestigationsBundle.mockRejectedValue(
      new Error('Failed to fetch'),
    );
    render(renderLabInvestigations());

    await waitFor(() => {
      expect(screen.getByText('Error loading lab tests')).toBeInTheDocument();
    });
  });

  it('renders urgent tests before non-urgent tests within each date group', async () => {
    mockFormatDateTime
      .mockReturnValueOnce({ formattedResult: '05/08/2025' })
      .mockReturnValueOnce({ formattedResult: '04/09/2025' })
      .mockReturnValueOnce({ formattedResult: '04/09/2025' });

    render(renderLabInvestigations());
    await waitFor(() => {
      expect(
        screen.getAllByText(/Complete Blood Count|Lipid Panel|Liver Function/),
      ).toHaveLength(3);
    });

    const testNames = screen
      .getAllByText(/Complete Blood Count|Lipid Panel|Liver Function/)
      .map((element) => element.textContent);

    expect(testNames).toEqual([
      'Complete Blood Count',
      'Lipid Panel',
      'Liver Function',
    ]);
    expect(screen.getAllByText('LAB_TEST_URGENT')).toHaveLength(1);
    expect(
      within(screen.getByTestId('table-row-test-2')).getByText(
        'LAB_TEST_URGENT',
      ),
    ).toBeInTheDocument();
  });

  it('opens first accordion item by default', async () => {
    mockFormatDateTime
      .mockReturnValueOnce({ formattedResult: '05/08/2025' })
      .mockReturnValueOnce({ formattedResult: '04/09/2025' })
      .mockReturnValueOnce({ formattedResult: '04/09/2025' });

    render(renderLabInvestigations());
    await waitForDate();

    const firstAccordionButton = screen.getByRole('button', {
      name: /05\/08\/2025/i,
    });
    const secondAccordionButton = screen.getByRole('button', {
      name: /04\/09\/2025/i,
    });

    expect(firstAccordionButton).toHaveAttribute('aria-expanded', 'true');
    expect(secondAccordionButton).toHaveAttribute('aria-expanded', 'false');
  });

  describe('emptyEncounterFilter condition', () => {
    it('should not fetch lab investigations when emptyEncounterFilter is true (episodeOfCareUuids has values and encounterUuids is empty)', async () => {
      render(
        renderLabInvestigations({ orderType: 'Lab Order' }, [], ['episode-1']),
      );

      await waitFor(() => {
        expect(
          screen.getByText('No lab investigations recorded'),
        ).toBeInTheDocument();
      });
      expect(mockGetLabInvestigationsBundle).not.toHaveBeenCalled();
    });

    it('should fetch lab investigations when emptyEncounterFilter is false (episodeOfCareUuids is empty)', async () => {
      mockFormatDateTime
        .mockReturnValueOnce({ formattedResult: '05/08/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' });

      render(
        renderLabInvestigations(
          { orderType: 'Lab Order' },
          ['encounter-1'],
          [],
        ),
      );
      await waitForDate();
      expect(mockGetLabInvestigationsBundle).toHaveBeenCalled();
    });

    it('should fetch lab investigations when emptyEncounterFilter is false (both have values)', async () => {
      mockFormatDateTime
        .mockReturnValueOnce({ formattedResult: '05/08/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' });

      render(
        renderLabInvestigations(
          { orderType: 'Lab Order' },
          ['encounter-1'],
          ['episode-1'],
        ),
      );
      await waitForDate();
      expect(mockGetLabInvestigationsBundle).toHaveBeenCalled();
    });

    it('should fetch lab investigations when emptyEncounterFilter is false (no episode provided)', async () => {
      mockFormatDateTime
        .mockReturnValueOnce({ formattedResult: '05/08/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' });

      render(renderLabInvestigations({ orderType: 'Lab Order' }));
      await waitForDate();
      expect(mockGetLabInvestigationsBundle).toHaveBeenCalled();
    });
  });

  describe('Accordion interactions', () => {
    it('should allow multiple accordions to be open at the same time', async () => {
      mockFormatDateTime
        .mockReturnValueOnce({ formattedResult: '05/08/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' });

      const user = userEvent.setup();
      render(renderLabInvestigations());
      await waitForDate();

      const secondAccordionButton = screen.getByRole('button', {
        name: /04\/09\/2025/i,
      });
      await user.click(secondAccordionButton);
      await waitFor(() => {
        expect(secondAccordionButton).toHaveAttribute('aria-expanded', 'true');
      });

      const firstAccordionButton = screen.getByRole('button', {
        name: /05\/08\/2025/i,
      });
      expect(firstAccordionButton).toHaveAttribute('aria-expanded', 'true');
      expect(secondAccordionButton).toHaveAttribute('aria-expanded', 'true');
    });

    it('should close accordion when clicking on open accordion', async () => {
      mockFormatDateTime
        .mockReturnValueOnce({ formattedResult: '05/08/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' });

      const user = userEvent.setup();
      render(renderLabInvestigations());
      await waitForDate();

      const firstAccordionButton = screen.getByRole('button', {
        name: /05\/08\/2025/i,
      });
      expect(firstAccordionButton).toHaveAttribute('aria-expanded', 'true');
      await user.click(firstAccordionButton);
      await waitFor(() => {
        expect(firstAccordionButton).toHaveAttribute('aria-expanded', 'false');
      });
    });
  });

  const createMockDiagnosticReports = (
    reports: Array<{ id: string; code: string; basedOnId: string }> = [
      { id: 'report-1', code: 'Complete Blood Count', basedOnId: 'test-1' },
    ],
  ): Bundle<DiagnosticReport> => ({
    resourceType: 'Bundle',
    type: 'searchset',
    entry: reports.map((report) => ({
      resource: {
        resourceType: 'DiagnosticReport',
        id: report.id,
        status: 'final',
        code: { text: report.code },
        basedOn: [{ reference: `ServiceRequest/${report.basedOnId}` }],
      } as DiagnosticReport,
    })),
  });

  const waitForDate = async () => {
    await waitFor(() => {
      expect(screen.getByText(/05\/08\/2025/i)).toBeInTheDocument();
    });
  };

  describe('Diagnostic reports fetching', () => {
    it('should fetch diagnostic reports when accordion is opened', async () => {
      mockFormatDateTime
        .mockReturnValueOnce({ formattedResult: '05/08/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' });

      mockGetDiagnosticReports.mockResolvedValue(createMockDiagnosticReports());
      render(renderLabInvestigations());
      await waitForDate();

      expect(mockGetDiagnosticReports).toHaveBeenCalledWith('patient-123', [
        'test-1',
      ]);
    });

    it('should pass reportIds to child component for processed reports', async () => {
      mockFormatDateTime
        .mockReturnValueOnce({ formattedResult: '05/08/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' });

      mockGetDiagnosticReports.mockResolvedValue(createMockDiagnosticReports());
      render(renderLabInvestigations());
      await waitForDate();

      expect(mockGetDiagnosticReports).toHaveBeenCalledWith('patient-123', [
        'test-1',
      ]);
    });

    it('should handle multiple diagnostic reports for a single service request', async () => {
      mockFormatDateTime
        .mockReturnValueOnce({ formattedResult: '05/08/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' });

      mockGetDiagnosticReports.mockResolvedValue(
        createMockDiagnosticReports([
          { id: 'report-1', code: 'Complete Blood Count', basedOnId: 'test-1' },
          { id: 'report-2', code: 'Complete Blood Count', basedOnId: 'test-1' },
        ]),
      );

      render(renderLabInvestigations());
      await waitForDate();

      expect(mockGetDiagnosticReports).toHaveBeenCalledWith('patient-123', [
        'test-1',
      ]);
    });
  });

  describe('attachments', () => {
    const reportWithAttachments = (): Bundle<DiagnosticReport> => ({
      resourceType: 'Bundle',
      type: 'searchset',
      entry: [
        {
          resource: {
            resourceType: 'DiagnosticReport',
            id: 'report-1',
            status: 'final',
            code: { text: 'Complete Blood Count' },
            basedOn: [{ reference: 'ServiceRequest/test-1' }],
            presentedForm: [
              {
                id: 'attachment-1',
                url: 'path/to/report.pdf',
                contentType: 'application/pdf',
              },
              {
                id: 'attachment-2',
                url: 'path/to/image.jpg',
                contentType: 'image/jpeg',
              },
            ],
          } as DiagnosticReport,
        },
      ],
    });

    it('shows no attachments link when the order has no attachments', async () => {
      render(renderLabInvestigations());
      await waitForDate();

      expect(
        screen.queryByText('LAB_TEST_VIEW_ATTACHMENT'),
      ).not.toBeInTheDocument();
    });

    it('shows the attachments link under results and opens every attachment in one modal', async () => {
      const user = userEvent.setup();
      mockGetDiagnosticReports.mockResolvedValue(reportWithAttachments());
      render(renderLabInvestigations());
      await waitForDate();

      const link = await within(
        screen.getByTestId('table-row-test-1'),
      ).findByText('LAB_TEST_VIEW_ATTACHMENT');
      await user.click(link);

      expect(screen.getByTestId('attachments-modal')).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: 'LAB_TEST_VIEW_ATTACHMENT' }),
      ).toBeInTheDocument();
      expect(screen.getByTitle('attachment-1')).toBeInTheDocument();
      expect(screen.getByAltText('attachment-2')).toBeInTheDocument();
    });
  });

  describe('cancel action', () => {
    const CANCEL_ACTION = {
      label: 'CANCEL_ACTION_LABEL',
      type: 'cancel',
      encounterType: 'Consultation',
      requiredPrivilege: ['app:clinical:cancelOrder'],
    };
    const CANCEL_PRIVILEGE = [
      { name: 'app:clinical:cancelOrder' },
    ] as UserPrivilege[];

    const order = (id: string, status: ServiceRequest['status']) =>
      ({
        resourceType: 'ServiceRequest',
        id,
        status,
        intent: 'order',
        subject: { reference: 'Patient/patient-123' },
        code: { text: `Order ${id}` },
        priority: 'routine',
        requester: { display: 'Dr. Test' },
        occurrencePeriod: { start: '2025-05-08T12:44:24+00:00' },
      }) as ServiceRequest;

    const renderWithPrivileges = (privileges: UserPrivilege[]) =>
      render(
        <UserPrivilegeContext.Provider
          value={{
            userPrivileges: privileges,
            setUserPrivileges: jest.fn(),
            isLoading: false,
            setIsLoading: jest.fn(),
            error: null,
            setError: jest.fn(),
          }}
        >
          {renderLabInvestigations({
            orderType: 'Lab Order',
            actions: [CANCEL_ACTION],
          })}
        </UserPrivilegeContext.Provider>,
      );

    beforeEach(() => {
      setupDefaultMocks(
        createMockBundle([
          order('open-1', 'active'),
          order('done-1', 'completed'),
        ]),
      );
    });

    it('shows the actions column and a Cancel menu only for an order that is neither completed nor cancelled', async () => {
      setupDefaultMocks(
        createMockBundle([
          order('open-1', 'active'),
          order('done-1', 'completed'),
          order('cancelled-1', 'revoked'),
        ]),
      );
      renderWithPrivileges(CANCEL_PRIVILEGE);

      expect(await screen.findByText('ACTIONS')).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByTestId('open-1-actions-menu')).toBeInTheDocument();
      });
      expect(
        screen.queryByTestId('done-1-actions-menu'),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId('cancelled-1-actions-menu'),
      ).not.toBeInTheDocument();
    });

    it('offers no Cancel once a result has been reported', async () => {
      setupDefaultMocks(
        createMockBundle([
          order('open-1', 'active'),
          order('reported-1', 'active'),
        ]),
      );
      mockGetDiagnosticReports.mockResolvedValue(
        createMockDiagnosticReports([
          { id: 'report-1', code: 'Order', basedOnId: 'reported-1' },
        ]),
      );
      renderWithPrivileges(CANCEL_PRIVILEGE);

      await screen.findByText('Order reported-1');
      await waitFor(() => {
        expect(
          screen.queryByTestId('reported-1-actions-menu'),
        ).not.toBeInTheDocument();
      });
      expect(screen.getByTestId('open-1-actions-menu')).toBeInTheDocument();
    });

    it('hides the actions column without the cancel privilege', async () => {
      renderWithPrivileges([]);

      await screen.findByText('Order open-1');
      expect(screen.queryByText('ACTIONS')).not.toBeInTheDocument();
    });

    it('opens the cancel panel for the order when Cancel is chosen', async () => {
      const user = userEvent.setup();
      renderWithPrivileges(CANCEL_PRIVILEGE);

      await user.click(await screen.findByTestId('open-1-actions-menu'));
      await user.click(await screen.findByTestId('open-1-action-cancel'));

      expect(dispatchConsultationStart).toHaveBeenCalledWith({
        context: {
          encounterType: 'Consultation',
          stoppedOrderReasonConceptSet: undefined,
        },
        action: {
          type: 'delete',
          resources: [
            expect.objectContaining({
              id: 'open-1',
              category: [{ text: 'Lab Order' }],
            }),
          ],
        },
      });
    });
  });

  describe('consultation saved event subscription', () => {
    it('registers consultation saved event listener', async () => {
      render(renderLabInvestigations());
      await waitFor(() => {
        expect(mockUseSubscribeConsultationSaved).toHaveBeenCalled();
      });
    });

    it('refetches data when consultation saved event is triggered with matching category', async () => {
      mockFormatDateTime
        .mockReturnValueOnce({ formattedResult: '05/08/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' });

      let eventCallback: (payload: any) => void = () => {};
      mockUseSubscribeConsultationSaved.mockImplementation((callback) => {
        eventCallback = callback;
      });
      render(renderLabInvestigations({ orderType: 'Lab Order' }));
      await waitForDate();

      mockGetLabInvestigationsBundle.mockClear();
      eventCallback({
        patientUUID: 'patient-123',
        updatedResources: {
          conditions: false,
          allergies: false,
          medications: false,
          serviceRequests: { 'lab order': true },
        },
      });

      await waitFor(() => {
        expect(mockGetLabInvestigationsBundle).toHaveBeenCalled();
      });
    });

    it('does not refetch when event is for different patient', async () => {
      mockFormatDateTime
        .mockReturnValueOnce({ formattedResult: '05/08/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' });

      let eventCallback: (payload: any) => void = () => {};
      mockUseSubscribeConsultationSaved.mockImplementation((callback) => {
        eventCallback = callback;
      });
      render(renderLabInvestigations({ orderType: 'Lab Order' }));
      await waitForDate();

      mockGetLabInvestigationsBundle.mockClear();
      eventCallback({
        patientUUID: 'different-patient',
        updatedResources: {
          conditions: false,
          allergies: false,
          medications: false,
          serviceRequests: { 'lab order': true },
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(mockGetLabInvestigationsBundle).not.toHaveBeenCalled();
    });

    it('does not refetch when different category was updated', async () => {
      mockFormatDateTime
        .mockReturnValueOnce({ formattedResult: '05/08/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' });

      let eventCallback: (payload: any) => void = () => {};
      mockUseSubscribeConsultationSaved.mockImplementation((callback) => {
        eventCallback = callback;
      });
      render(renderLabInvestigations({ orderType: 'Lab Order' }));
      await waitForDate();

      mockGetLabInvestigationsBundle.mockClear();
      eventCallback({
        patientUUID: 'patient-123',
        updatedResources: {
          conditions: false,
          allergies: false,
          medications: false,
          serviceRequests: { 'radiology order': true },
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(mockGetLabInvestigationsBundle).not.toHaveBeenCalled();
    });

    it('does not refetch when serviceRequests is empty', async () => {
      mockFormatDateTime
        .mockReturnValueOnce({ formattedResult: '05/08/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' })
        .mockReturnValueOnce({ formattedResult: '04/09/2025' });

      let eventCallback: (payload: any) => void = () => {};
      mockUseSubscribeConsultationSaved.mockImplementation((callback) => {
        eventCallback = callback;
      });
      render(renderLabInvestigations({ orderType: 'Lab Order' }));
      await waitForDate();

      mockGetLabInvestigationsBundle.mockClear();
      eventCallback({
        patientUUID: 'patient-123',
        updatedResources: {
          conditions: true,
          allergies: false,
          medications: false,
          serviceRequests: {},
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(mockGetLabInvestigationsBundle).not.toHaveBeenCalled();
    });
  });
});
