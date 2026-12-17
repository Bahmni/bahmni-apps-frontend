import { useTranslation, getDiagnosticReportBundle } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Bundle } from 'fhir/r4';

import type { CancellationDetails } from '../../utils/Investigations';
import LabInvestigationItem from '../LabInvestigationItem';
import {
  FormattedLabInvestigations,
  LabInvestigationPriority,
} from '../models';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: jest.fn(),
  getDiagnosticReportBundle: jest.fn(),
}));

jest.mock('react-router', () => ({
  useParams: jest.fn(),
}));

const mockUseTranslation = useTranslation as jest.MockedFunction<
  typeof useTranslation
>;
const mockGetDiagnosticReportBundle =
  getDiagnosticReportBundle as jest.MockedFunction<
    typeof getDiagnosticReportBundle
  >;

describe('LabInvestigationItem', () => {
  const baseLabTest: FormattedLabInvestigations = {
    id: 'test-123',
    testName: 'Complete Blood Count',
    priority: LabInvestigationPriority.routine,
    orderedBy: 'Dr. Smith',
    orderedDate: '2025-05-08T12:44:24+00:00',
    formattedDate: '05/08/2025',
    result: undefined,
    testType: 'Individual',
    status: 'active',
  };

  const renderWithQueryClient = (component: React.ReactElement) => {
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
      <QueryClientProvider client={queryClient}>
        {component}
      </QueryClientProvider>,
    );
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockUseTranslation.mockReturnValue({
      t: ((key: string) => {
        const translations: Record<string, string> = {
          LAB_TEST_PANEL: 'Panel',
          LAB_TEST_STAT: 'STAT',
          LAB_TEST_URGENT: 'STAT',
          LAB_TEST_ORDERED_BY: 'Ordered by',
          LAB_TEST_RESULTS_PENDING: 'Results Pending',
          LAB_TEST_NAME: 'Test Name',
          LAB_TEST_RESULT: 'Result',
          LAB_TEST_REFERENCE_RANGE: 'Reference Range',
          LAB_TEST_REPORTED_ON: 'Reported On',
          LAB_TEST_ACTIONS: 'Actions',
          LAB_TEST_VIEW_ATTACHMENT: 'View Attachment (2)',
          LAB_TEST_ERROR_LOADING: 'Error loading results',
          REVOKED_STATUS: 'Cancelled',
          ORDER_CANCELLATION_NOTE: 'Cancellation note:',
          ORDER_CANCELLED_BY: 'by',
          ORDER_NOTE: 'Order note',
        };
        return translations[key] || key;
      }) as any,
    } as any);
  });

  it('renders test name', () => {
    renderWithQueryClient(
      <LabInvestigationItem
        test={baseLabTest}
        isOpen={false}
        hasProcessedReport={false}
      />,
    );

    expect(screen.getByText('Complete Blood Count')).toBeInTheDocument();
  });

  it('renders ordered by information', () => {
    renderWithQueryClient(
      <LabInvestigationItem
        test={baseLabTest}
        isOpen={false}
        hasProcessedReport={false}
      />,
    );

    expect(screen.getByText('Ordered by: Dr. Smith')).toBeInTheDocument();
  });

  it('shows test type info only for Panel tests', () => {
    const panelTest = { ...baseLabTest, testType: 'Panel' };
    renderWithQueryClient(
      <LabInvestigationItem
        test={panelTest}
        isOpen={false}
        hasProcessedReport={false}
      />,
    );

    expect(screen.getByText('Panel')).toBeInTheDocument();
  });

  it('does not show test type info for non-Panel tests', () => {
    renderWithQueryClient(
      <LabInvestigationItem
        test={baseLabTest}
        isOpen={false}
        hasProcessedReport={false}
      />,
    );

    expect(screen.queryByText('Individual')).not.toBeInTheDocument();
  });

  it('shows priority tag for stat priority', () => {
    const statTest = {
      ...baseLabTest,
      priority: LabInvestigationPriority.stat,
    };
    renderWithQueryClient(
      <LabInvestigationItem
        test={statTest}
        isOpen={false}
        hasProcessedReport={false}
      />,
    );

    expect(screen.getByText('STAT')).toBeInTheDocument();
  });

  it('does not show priority tag for routine priority', () => {
    renderWithQueryClient(
      <LabInvestigationItem
        test={baseLabTest}
        isOpen={false}
        hasProcessedReport={false}
      />,
    );

    expect(screen.queryByText('STAT')).not.toBeInTheDocument();
    expect(
      screen.queryByTestId(
        `lab-test-priority-${LabInvestigationPriority.routine}`,
      ),
    ).not.toBeInTheDocument();
  });

  it('renders Panel test with stat priority correctly', () => {
    const panelStatTest = {
      ...baseLabTest,
      testType: 'Panel',
      priority: LabInvestigationPriority.stat,
    };
    renderWithQueryClient(
      <LabInvestigationItem
        test={panelStatTest}
        isOpen={false}
        hasProcessedReport={false}
      />,
    );

    expect(screen.getByText('Complete Blood Count')).toBeInTheDocument();
    expect(screen.getByText('Panel')).toBeInTheDocument();
    expect(screen.getByText('STAT')).toBeInTheDocument();
    expect(screen.getByText('Ordered by: Dr. Smith')).toBeInTheDocument();
  });

  it('renders note tooltip when note is present', () => {
    const testWithNote = {
      ...baseLabTest,
      note: 'Patient fasting required',
    };
    renderWithQueryClient(
      <LabInvestigationItem
        test={testWithNote}
        isOpen={false}
        hasProcessedReport={false}
      />,
    );

    const tooltipButton = screen.getByRole('button', {
      name: 'Show information',
    });
    expect(tooltipButton).toBeInTheDocument();
    expect(screen.getByText('Patient fasting required')).toBeInTheDocument();
  });

  it('does not render note tooltip when note is absent', () => {
    renderWithQueryClient(
      <LabInvestigationItem
        test={baseLabTest}
        isOpen={false}
        hasProcessedReport={false}
      />,
    );

    const tooltipButton = screen.queryByRole('button', {
      name: 'Show information',
    });
    expect(tooltipButton).not.toBeInTheDocument();
  });

  it('does not show results when accordion is closed', () => {
    renderWithQueryClient(
      <LabInvestigationItem
        test={baseLabTest}
        isOpen={false}
        hasProcessedReport={false}
      />,
    );

    expect(screen.queryByText('Results Pending ....')).not.toBeInTheDocument();
  });

  it('shows results pending when accordion is open but no processed report', () => {
    renderWithQueryClient(
      <LabInvestigationItem
        test={baseLabTest}
        isOpen
        hasProcessedReport={false}
      />,
    );

    expect(screen.getByText('Results Pending ....')).toBeInTheDocument();
  });

  const openTooltipLines = async (testId = 'test-123') => {
    await userEvent.click(
      within(screen.getByTestId(`${testId}-note-tooltip`)).getByRole('button'),
    );
    return Array.from(
      (await screen.findByTestId(`${testId}-note-tooltip-content`)).children,
    ).map((line) => line.textContent);
  };

  describe('cancelled order', () => {
    const cancelledTest: FormattedLabInvestigations = {
      ...baseLabTest,
      status: 'revoked',
    };
    const details = {
      reason: 'Order got cancelled',
      cancelledBy: 'Sarah Johnson',
      cancelledOn: '2025-05-09T09:00:00+00:00',
    };

    it('shows Cancelled instead of results pending when open and there is no report', () => {
      renderWithQueryClient(
        <LabInvestigationItem
          test={cancelledTest}
          isOpen
          hasProcessedReport={false}
        />,
      );

      expect(screen.getByText('Cancelled')).toBeInTheDocument();
      expect(
        screen.queryByText('Results Pending ....'),
      ).not.toBeInTheDocument();
    });

    it('still shows the results that were captured before the order was cancelled', async () => {
      mockGetDiagnosticReportBundle.mockResolvedValue({
        resourceType: 'Bundle',
        type: 'collection',
        entry: [
          {
            resource: {
              resourceType: 'DiagnosticReport',
              id: 'report-1',
              status: 'final',
              code: { text: 'CBC' },
            },
          },
          {
            resource: {
              resourceType: 'Observation',
              id: 'obs-1',
              status: 'final',
              code: { text: 'Hemoglobin' },
              valueQuantity: { value: 14.5, unit: 'g/dL' },
            },
          },
        ],
      } as Bundle);

      renderWithQueryClient(
        <LabInvestigationItem
          test={{ ...cancelledTest, reportIds: ['report-1'] }}
          isOpen
          hasProcessedReport
        />,
      );

      expect(await screen.findByText('Hemoglobin')).toBeInTheDocument();
      expect(screen.queryByText('Cancelled')).not.toBeInTheDocument();
    });

    describe('order tooltip', () => {
      const cancellationBlock = [
        'Cancellation note:',
        'Order got cancelled',
        expect.stringMatching(/by Sarah Johnson$/),
      ];
      const orderNote = 'please prepare patient';

      const shownScenarios = [
        {
          name: 'the cancellation details of a cancelled order',
          cancelled: true,
          details,
          expected: cancellationBlock,
        },
        {
          name: 'the order note above the cancellation details of a cancelled order',
          cancelled: true,
          note: orderNote,
          details,
          expected: [orderNote, ...cancellationBlock],
        },
        {
          name: 'the note once when the order note is the cancellation note',
          cancelled: true,
          note: 'patient moved away',
          details: { ...details, note: 'patient moved away' },
          expected: [
            'Cancellation note:',
            'Order got cancelled',
            'patient moved away',
            expect.stringMatching(/by Sarah Johnson$/),
          ],
        },
        {
          name: 'only the order note when the cancellation details are empty',
          cancelled: true,
          note: orderNote,
          details: {},
          expected: [orderNote],
        },
        {
          name: 'only the order note when a cancelled order has no cancellation details',
          cancelled: true,
          note: orderNote,
          expected: [orderNote],
        },
        {
          name: 'only the order note for an order that is not cancelled',
          cancelled: false,
          note: orderNote,
          details,
          expected: [orderNote],
        },
      ];

      const hiddenScenarios = [
        {
          name: 'no tooltip for a cancelled order without a note or cancellation details',
          cancelled: true,
          details: {},
        },
        {
          name: 'no tooltip for an order that is not cancelled and has no note',
          cancelled: false,
          details,
        },
      ];

      const renderScenario = (scenario: {
        cancelled: boolean;
        note?: string;
        details?: CancellationDetails;
      }) =>
        renderWithQueryClient(
          <LabInvestigationItem
            test={{
              ...(scenario.cancelled ? cancelledTest : baseLabTest),
              note: scenario.note,
            }}
            cancellationDetails={scenario.details}
            isOpen={false}
            hasProcessedReport={false}
          />,
        );

      it.each(shownScenarios)('shows $name', async (scenario) => {
        renderScenario(scenario);

        const tooltip = screen.getByTestId('test-123-note-tooltip');
        expect(
          screen.getByText('Complete Blood Count').parentElement,
        ).toContainElement(tooltip);
        expect(
          within(tooltip).getByLabelText('Order note'),
        ).toBeInTheDocument();
        expect(await openTooltipLines()).toEqual(scenario.expected);
      });

      it.each(hiddenScenarios)('shows $name', (scenario) => {
        renderScenario(scenario);

        expect(
          screen.queryByTestId('test-123-note-tooltip'),
        ).not.toBeInTheDocument();
      });
    });
  });

  it('shows loading skeleton then results when data is fetched', async () => {
    const mockBundle: Bundle = {
      resourceType: 'Bundle',
      type: 'collection',
      entry: [
        {
          resource: {
            resourceType: 'DiagnosticReport',
            id: 'report-1',
            status: 'final',
            code: { text: 'CBC' },
          },
        },
        {
          resource: {
            resourceType: 'Observation',
            id: 'obs-1',
            status: 'final',
            code: { text: 'Hemoglobin' },
            valueQuantity: { value: 14.5, unit: 'g/dL' },
          },
        },
      ],
    };

    mockGetDiagnosticReportBundle.mockResolvedValue(mockBundle);

    const testWithReports = {
      ...baseLabTest,
      reportIds: ['report-1'],
    };

    renderWithQueryClient(
      <LabInvestigationItem test={testWithReports} isOpen hasProcessedReport />,
    );

    expect(
      screen.getByTestId(
        'lab-test-results-table-Complete Blood Count-skeleton',
      ),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.queryByTestId(
          'lab-test-results-table-Complete Blood Count-skeleton',
        ),
      ).not.toBeInTheDocument();
      expect(screen.getByText('Hemoglobin')).toBeInTheDocument();
    });
  });

  it('fetches and merges results from multiple diagnostic reports', async () => {
    const mockBundle1: Bundle = {
      resourceType: 'Bundle',
      type: 'collection',
      entry: [
        {
          resource: {
            resourceType: 'DiagnosticReport',
            id: 'report-1',
            status: 'final',
            code: { text: 'CBC' },
          },
        },
        {
          resource: {
            resourceType: 'Observation',
            id: 'obs-1',
            status: 'final',
            code: { text: 'Hemoglobin' },
            valueQuantity: { value: 14.5, unit: 'g/dL' },
          },
        },
      ],
    };

    const mockBundle2: Bundle = {
      resourceType: 'Bundle',
      type: 'collection',
      entry: [
        {
          resource: {
            resourceType: 'DiagnosticReport',
            id: 'report-2',
            status: 'final',
            code: { text: 'CBC' },
          },
        },
        {
          resource: {
            resourceType: 'Observation',
            id: 'obs-2',
            status: 'final',
            code: { text: 'WBC Count' },
            valueQuantity: { value: 8.5, unit: 'K/uL' },
          },
        },
      ],
    };

    mockGetDiagnosticReportBundle
      .mockResolvedValueOnce(mockBundle1)
      .mockResolvedValueOnce(mockBundle2);

    const testWithMultipleReports = {
      ...baseLabTest,
      reportIds: ['report-1', 'report-2'],
    };

    renderWithQueryClient(
      <LabInvestigationItem
        test={testWithMultipleReports}
        isOpen
        hasProcessedReport
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Hemoglobin')).toBeInTheDocument();
      expect(screen.getByText('WBC Count')).toBeInTheDocument();
    });

    expect(mockGetDiagnosticReportBundle).toHaveBeenCalledTimes(2);
    expect(mockGetDiagnosticReportBundle).toHaveBeenCalledWith('report-1');
    expect(mockGetDiagnosticReportBundle).toHaveBeenCalledWith('report-2');
  });

  it('handles undefined reportIds gracefully', async () => {
    renderWithQueryClient(
      <LabInvestigationItem
        test={baseLabTest}
        isOpen
        hasProcessedReport={false}
      />,
    );

    expect(screen.getByText('Results Pending ....')).toBeInTheDocument();

    expect(mockGetDiagnosticReportBundle).not.toHaveBeenCalled();
  });

  it('handles error when fetching multiple reports', async () => {
    const mockBundle1: Bundle = {
      resourceType: 'Bundle',
      type: 'collection',
      entry: [
        {
          resource: {
            resourceType: 'DiagnosticReport',
            id: 'report-1',
            status: 'final',
            code: { text: 'CBC' },
          },
        },
        {
          resource: {
            resourceType: 'Observation',
            id: 'obs-1',
            status: 'final',
            code: { text: 'Hemoglobin' },
            valueQuantity: { value: 14.5, unit: 'g/dL' },
          },
        },
      ],
    };

    mockGetDiagnosticReportBundle
      .mockResolvedValueOnce(mockBundle1)
      .mockRejectedValueOnce(new Error('Failed to fetch report'));

    const testWithMultipleReports = {
      ...baseLabTest,
      reportIds: ['report-1', 'report-2'],
    };

    renderWithQueryClient(
      <LabInvestigationItem
        test={testWithMultipleReports}
        isOpen
        hasProcessedReport
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Error loading results')).toBeInTheDocument();
    });
  });

  describe('attachments', () => {
    it('does not show view attachments link when no attachments', () => {
      renderWithQueryClient(
        <LabInvestigationItem
          test={baseLabTest}
          isOpen={false}
          hasProcessedReport={false}
        />,
      );

      expect(screen.queryByText(/View Attachment/i)).not.toBeInTheDocument();
    });

    it('shows view attachments link with count when attachments exist', () => {
      const testWithAttachments = {
        ...baseLabTest,
        attachments: [
          {
            id: 'attachment-1',
            url: 'path/to/report1.pdf',
            contentType: 'application/pdf',
          },
          {
            id: 'attachment-2',
            url: 'path/to/report2.jpg',
            contentType: 'image/jpeg',
          },
        ],
      };

      const { container } = renderWithQueryClient(
        <LabInvestigationItem
          test={testWithAttachments}
          isOpen={false}
          hasProcessedReport={false}
        />,
      );

      const link = container.querySelector('.viewAttachmentsLink');
      expect(link).toBeInTheDocument();
      expect(link).toHaveTextContent('View Attachment (2)');
    });

    it('opens attachments modal when clicking view attachments link', async () => {
      const user = userEvent.setup();
      const testWithAttachments = {
        ...baseLabTest,
        attachments: [
          {
            id: 'attachment-1',
            url: 'path/to/report.pdf',
            contentType: 'application/pdf',
          },
        ],
      };

      const { container } = renderWithQueryClient(
        <LabInvestigationItem
          test={testWithAttachments}
          isOpen={false}
          hasProcessedReport={false}
        />,
      );

      const viewAttachmentsLink = container.querySelector(
        '.viewAttachmentsLink',
      );
      expect(viewAttachmentsLink).toBeInTheDocument();
      await user.click(viewAttachmentsLink!);

      expect(screen.getByTestId('attachments-modal')).toBeInTheDocument();
    });

    it('displays modal with correct heading and attachment count', async () => {
      const user = userEvent.setup();
      const testWithAttachments = {
        ...baseLabTest,
        attachments: [
          {
            id: 'attachment-1',
            url: 'path/to/report1.pdf',
            contentType: 'application/pdf',
          },
          {
            id: 'attachment-2',
            url: 'path/to/report2.jpg',
            contentType: 'image/jpeg',
          },
        ],
      };

      const { container } = renderWithQueryClient(
        <LabInvestigationItem
          test={testWithAttachments}
          isOpen={false}
          hasProcessedReport={false}
        />,
      );

      const viewAttachmentsLink = container.querySelector(
        '.viewAttachmentsLink',
      );
      expect(viewAttachmentsLink).toBeInTheDocument();
      await user.click(viewAttachmentsLink!);

      expect(
        screen.getByRole('heading', { name: /View Attachment \(2\)/i }),
      ).toBeInTheDocument();
    });

    it('renders attachment viewer for each attachment', async () => {
      const user = userEvent.setup();
      const testWithAttachments = {
        ...baseLabTest,
        attachments: [
          {
            id: 'attachment-1',
            url: 'path/to/report1.pdf',
            contentType: 'application/pdf',
          },
          {
            id: 'attachment-2',
            url: 'path/to/image.jpg',
            contentType: 'image/jpeg',
          },
        ],
      };

      const { container } = renderWithQueryClient(
        <LabInvestigationItem
          test={testWithAttachments}
          isOpen={false}
          hasProcessedReport={false}
        />,
      );

      const viewAttachmentsLink = container.querySelector(
        '.viewAttachmentsLink',
      );
      expect(viewAttachmentsLink).toBeInTheDocument();
      await user.click(viewAttachmentsLink!);

      const iframe = screen.getByTitle('attachment-1');
      const img = screen.getByAltText('attachment-2');
      expect(iframe).toBeInTheDocument();
      expect(img).toBeInTheDocument();
    });

    it('shows view attachments link for panel tests with attachments', () => {
      const panelTestWithAttachments = {
        ...baseLabTest,
        testType: 'Panel',
        attachments: [
          {
            id: 'attachment-1',
            url: 'path/to/panel-report.pdf',
            contentType: 'application/pdf',
          },
          {
            id: 'attachment-2',
            url: 'path/to/panel-report.pdf',
            contentType: 'application/pdf',
          },
        ],
      };

      const { container } = renderWithQueryClient(
        <LabInvestigationItem
          test={panelTestWithAttachments}
          isOpen={false}
          hasProcessedReport={false}
        />,
      );

      expect(screen.getByText('Panel')).toBeInTheDocument();
      const link = container.querySelector('.viewAttachmentsLink');
      expect(link).toBeInTheDocument();
      expect(link).toHaveTextContent('View Attachment (2)');
    });
  });
});
