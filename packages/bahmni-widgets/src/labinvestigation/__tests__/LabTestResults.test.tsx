import { useTranslation, getDiagnosticReportBundle } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { Bundle } from 'fhir/r4';

import LabTestResults from '../LabTestResults';
import {
  FormattedLabInvestigations,
  LabInvestigationPriority,
} from '../models';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: jest.fn(),
  getDiagnosticReportBundle: jest.fn(),
}));

const mockUseTranslation = useTranslation as jest.MockedFunction<
  typeof useTranslation
>;
const mockGetDiagnosticReportBundle =
  getDiagnosticReportBundle as jest.MockedFunction<
    typeof getDiagnosticReportBundle
  >;

const buildBundle = (
  reportId: string,
  observationId: string,
  testName: string,
  value: number,
  unit: string,
): Bundle => ({
  resourceType: 'Bundle',
  type: 'collection',
  entry: [
    {
      resource: {
        resourceType: 'DiagnosticReport',
        id: reportId,
        status: 'final',
        code: { text: 'CBC' },
      },
    },
    {
      resource: {
        resourceType: 'Observation',
        id: observationId,
        status: 'final',
        code: { text: testName },
        valueQuantity: { value, unit },
      },
    },
  ],
});

describe('LabTestResults', () => {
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
        queries: { retry: false, staleTime: 0, gcTime: 0 },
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
          LAB_TEST_RESULTS_PENDING: 'Results Pending',
          LAB_TEST_NAME: 'Test Name',
          LAB_TEST_RESULT: 'Result',
          LAB_TEST_REFERENCE_RANGE: 'Reference Range',
          LAB_TEST_REPORTED_ON: 'Reported On',
          LAB_TEST_ERROR_LOADING: 'Error loading results',
          REVOKED_STATUS: 'Cancelled',
        };
        return translations[key] || key;
      }) as any,
    } as any);
  });

  it('shows results pending when there is no processed report', () => {
    renderWithQueryClient(<LabTestResults test={baseLabTest} />);

    expect(screen.getByText('Results Pending ....')).toBeInTheDocument();
    expect(mockGetDiagnosticReportBundle).not.toHaveBeenCalled();
  });

  it('shows Cancelled instead of results pending for a cancelled order without a report', () => {
    renderWithQueryClient(
      <LabTestResults test={{ ...baseLabTest, status: 'revoked' }} />,
    );

    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByText('Results Pending ....')).not.toBeInTheDocument();
  });

  it('shows loading skeleton then results when data is fetched', async () => {
    mockGetDiagnosticReportBundle.mockResolvedValue(
      buildBundle('report-1', 'obs-1', 'Hemoglobin', 14.5, 'g/dL'),
    );

    renderWithQueryClient(
      <LabTestResults test={{ ...baseLabTest, reportIds: ['report-1'] }} />,
    );

    expect(
      screen.getByTestId(
        'lab-test-results-table-Complete Blood Count-skeleton',
      ),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Hemoglobin')).toBeInTheDocument();
    });
    expect(
      screen.queryByTestId(
        'lab-test-results-table-Complete Blood Count-skeleton',
      ),
    ).not.toBeInTheDocument();
  });

  it('still shows the results captured before the order was cancelled', async () => {
    mockGetDiagnosticReportBundle.mockResolvedValue(
      buildBundle('report-1', 'obs-1', 'Hemoglobin', 14.5, 'g/dL'),
    );

    renderWithQueryClient(
      <LabTestResults
        test={{ ...baseLabTest, status: 'revoked', reportIds: ['report-1'] }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Hemoglobin')).toBeInTheDocument();
    });
    expect(screen.queryByText('Cancelled')).not.toBeInTheDocument();
  });

  it('fetches and merges results from multiple diagnostic reports', async () => {
    mockGetDiagnosticReportBundle
      .mockResolvedValueOnce(
        buildBundle('report-1', 'obs-1', 'Hemoglobin', 14.5, 'g/dL'),
      )
      .mockResolvedValueOnce(
        buildBundle('report-2', 'obs-2', 'WBC Count', 8.5, 'K/uL'),
      );

    renderWithQueryClient(
      <LabTestResults
        test={{ ...baseLabTest, reportIds: ['report-1', 'report-2'] }}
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

  it('shows an error when fetching a report fails', async () => {
    mockGetDiagnosticReportBundle
      .mockResolvedValueOnce(
        buildBundle('report-1', 'obs-1', 'Hemoglobin', 14.5, 'g/dL'),
      )
      .mockRejectedValueOnce(new Error('Failed to fetch report'));

    renderWithQueryClient(
      <LabTestResults
        test={{ ...baseLabTest, reportIds: ['report-1', 'report-2'] }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Error loading results')).toBeInTheDocument();
    });
  });
});
