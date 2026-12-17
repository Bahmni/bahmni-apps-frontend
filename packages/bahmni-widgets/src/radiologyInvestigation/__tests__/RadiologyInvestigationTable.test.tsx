import {
  getCategoryUuidFromOrderTypes,
  getPatientRadiologyInvestigationBundleWithImagingStudy,
  getCancellationRecord,
  getDiagnosticReports,
  dispatchAuditEvent,
  dispatchConsultationStart,
  useSubscribeConsultationSaved,
  useTranslation,
  DEFAULT_DATE_FORMAT_STORAGE_KEY,
  type UserPrivilege,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, act, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Bundle, ServiceRequest } from 'fhir/r4';
import { axe, toHaveNoViolations } from 'jest-axe';
import { useNotification } from '../../notification';
import { UserPrivilegeContext } from '../../userPrivileges/UserPrivilegeContext';
import {
  mockCategoryUuid,
  createMockServiceRequest,
  createMockBundleWithServiceRequestAndImagingStudy,
  createMockImagingStudy,
} from '../__mocks__/mocks';
import RadiologyInvestigationTable from '../RadiologyInvestigationTable';

expect.extend(toHaveNoViolations);

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: jest.fn(),
  getCategoryUuidFromOrderTypes: jest.fn(),
  getPatientRadiologyInvestigationBundleWithImagingStudy: jest.fn(),
  getDiagnosticReports: jest.fn(),
  getCancellationRecord: jest.fn(),
  dispatchAuditEvent: jest.fn(),
  dispatchConsultationStart: jest.fn(),
  useSubscribeConsultationSaved: jest.fn(),
}));

jest.mock('../../genericServiceRequest/utils', () => ({
  getStatusDotClassName: jest.fn().mockReturnValue(''),
}));

jest.mock('../../notification', () => ({
  useNotification: jest.fn(),
}));

jest.mock('../../hooks/usePatientUUID', () => ({
  usePatientUUID: jest.fn(() => 'test-patient-uuid'),
}));

jest.mock('../../radiologyInvestigationReport', () => ({
  RadiologyInvestigationReport: ({ reportId }: { reportId: string }) => (
    <div data-testid="radiology-observations-test-id">
      Report ID: {reportId}
    </div>
  ),
}));

jest.mock('../QualityAssessment', () => ({
  QualityAssessment: ({ imagingStudyId }: { imagingStudyId: string }) => (
    <div data-testid="quality-assessment-test-id">
      Imaging Study ID: {imagingStudyId}
    </div>
  ),
}));

const mockUseTranslation = useTranslation as jest.MockedFunction<
  typeof useTranslation
>;
const mockGetCategoryUuidFromOrderTypes =
  getCategoryUuidFromOrderTypes as jest.MockedFunction<
    typeof getCategoryUuidFromOrderTypes
  >;
const mockGetPatientRadiologyInvestigationBundleWithImagingStudy =
  getPatientRadiologyInvestigationBundleWithImagingStudy as jest.MockedFunction<
    typeof getPatientRadiologyInvestigationBundleWithImagingStudy
  >;
const mockGetDiagnosticReports = getDiagnosticReports as jest.MockedFunction<
  typeof getDiagnosticReports
>;
const mockDispatchAuditEvent = dispatchAuditEvent as jest.MockedFunction<
  typeof dispatchAuditEvent
>;
const mockUseNotification = useNotification as jest.MockedFunction<
  typeof useNotification
>;
const mockUseSubscribeConsultationSaved =
  useSubscribeConsultationSaved as jest.MockedFunction<
    typeof useSubscribeConsultationSaved
  >;

const renderRadiologyInvestigationTable = (
  config: Record<string, unknown> = { orderType: 'Radiology Order' },
  encounterUuids?: string[],
  episodeOfCareUuids?: string[],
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

  return (
    <QueryClientProvider client={queryClient}>
      <RadiologyInvestigationTable
        config={config}
        encounterUuids={encounterUuids}
        episodeOfCareUuids={episodeOfCareUuids}
      />
    </QueryClientProvider>
  );
};

describe('RadiologyInvestigationTable', () => {
  const mockAddNotification = jest.fn();

  const mockBundleWithInvestigations =
    createMockBundleWithServiceRequestAndImagingStudy(
      createMockServiceRequest({
        id: 'investigation-1',
        code: { text: 'Chest X-Ray' },
        priority: 'stat',
        requester: { display: 'Dr. Smith' },
        occurrencePeriod: { start: '2023-12-01T10:30:00.000Z' },
      }),
      [],
    );

  const mockBundleWithCTScan =
    createMockBundleWithServiceRequestAndImagingStudy(
      createMockServiceRequest({
        id: 'investigation-2',
        code: { text: 'CT Scan' },
        priority: 'routine',
        requester: { display: 'Dr. Johnson' },
        occurrencePeriod: { start: '2023-12-01T14:15:00.000Z' },
      }),
      [],
    );

  const mockBundleWithMultipleInvestigations = {
    resourceType: 'Bundle' as const,
    type: 'searchset' as const,
    entry: [
      ...(mockBundleWithInvestigations.entry ?? []),
      ...(mockBundleWithCTScan.entry ?? []),
    ],
  };

  afterEach(() => {
    localStorage.removeItem(DEFAULT_DATE_FORMAT_STORAGE_KEY);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    // Pin the date format so assertions like '12/01/2023' don't depend on
    // the host machine's/CI runner's default Intl locale (getBrowserLocaleDateFormat
    // falls back to it and can resolve to a DD/MM order on non-US locales).
    localStorage.setItem(DEFAULT_DATE_FORMAT_STORAGE_KEY, 'MM/dd/yyyy');

    mockUseTranslation.mockReturnValue({
      t: (key: string) => {
        const translations: Record<string, string> = {
          RADIOLOGY_INVESTIGATION_NAME: 'Investigation Name',
          RADIOLOGY_RESULTS: 'Results',
          RADIOLOGY_ORDERED_BY: 'Ordered By',
          RADIOLOGY_ORDERED_ON: 'Ordered On',
          SERVICE_REQUEST_ORDERED_STATUS: 'Status',
          RADIOLOGY_INVESTIGATION_HEADING: 'Radiology Investigations',
          NO_RADIOLOGY_INVESTIGATIONS: 'No radiology investigations recorded',
          ERROR_DEFAULT_TITLE: 'Error',
          RADIOLOGY_PRIORITY_URGENT: 'Urgent',
          RADIOLOGY_VIEW_IMAGES: 'View Images',
          RADIOLOGY_VIEW_REPORT: 'View Report',
          RADIOLOGY_VIEW_QA: 'View Quality Assessment',
          RADIOLOGY_QUALITY_ASSESSMENT: 'Quality Assessment',
          IN_PROGRESS_STATUS: 'In Progress',
          COMPLETED_STATUS: 'Completed',
          REVOKED_STATUS: 'Revoked',
          UNKNOWN_STATUS: 'Unknown',
        };
        return translations[key] || key;
      },
    } as any);

    mockUseNotification.mockReturnValue({
      addNotification: mockAddNotification,
      notifications: [],
      removeNotification: jest.fn(),
      clearAllNotifications: jest.fn(),
    });

    mockGetCategoryUuidFromOrderTypes.mockResolvedValue(mockCategoryUuid);
    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      { resourceType: 'Bundle', type: 'searchset', entry: [] },
    );
    mockGetDiagnosticReports.mockResolvedValue({
      resourceType: 'Bundle',
      type: 'searchset',
      entry: [],
    });
    mockUseSubscribeConsultationSaved.mockImplementation(() => {});
  });

  it('should show loading state when data is loading', () => {
    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockImplementation(
      () => new Promise(() => {}),
    );

    render(renderRadiologyInvestigationTable());

    expect(
      screen.getByTestId('radiology-investigations-table-test-id'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('radiology-investigations-table-skeleton'),
    ).toBeInTheDocument();
  });

  it('should show error state when an error occurs', async () => {
    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockRejectedValue(
      new Error('An unexpected error occurred'),
    );

    render(renderRadiologyInvestigationTable());

    await waitFor(() => {
      expect(
        screen.getByTestId('radiology-investigations-table-error'),
      ).toBeInTheDocument();
    });

    expect(mockAddNotification).toHaveBeenCalledWith({
      type: 'error',
      title: 'Error',
      message: 'An unexpected error occurred',
    });
  });

  it('should fetch categoryUuid and resolve when config has orderType', async () => {
    render(
      renderRadiologyInvestigationTable({
        orderType: 'Radiology Order',
      }),
    );

    await waitFor(() => {
      expect(mockGetCategoryUuidFromOrderTypes).toHaveBeenCalledWith(
        'Radiology Order',
      );
    });

    await waitFor(() => {
      expect(
        mockGetPatientRadiologyInvestigationBundleWithImagingStudy,
      ).toHaveBeenCalled();
    });
  });

  it('should not fetch radiology investigations when order type is not found', async () => {
    mockGetCategoryUuidFromOrderTypes.mockResolvedValue(undefined);

    render(
      renderRadiologyInvestigationTable({
        orderType: 'Non-existent Order Type',
      }),
    );

    await waitFor(() => {
      expect(mockGetCategoryUuidFromOrderTypes).toHaveBeenCalled();
    });

    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(
      mockGetPatientRadiologyInvestigationBundleWithImagingStudy,
    ).not.toHaveBeenCalled();
  });

  it('should show error notification when order types query fails', async () => {
    mockGetCategoryUuidFromOrderTypes.mockRejectedValue(
      new Error('Failed to fetch order types'),
    );

    render(
      renderRadiologyInvestigationTable({
        orderType: 'Radiology Order',
      }),
    );

    await waitFor(() => {
      expect(mockAddNotification).toHaveBeenCalledWith({
        type: 'error',
        title: 'Error',
        message: 'Failed to fetch order types',
      });
    });
  });

  it('should show empty state when there is no data', async () => {
    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      [],
    );

    render(renderRadiologyInvestigationTable());

    await waitFor(() => {
      expect(
        screen.getByTestId('radiology-investigations-table-empty'),
      ).toBeInTheDocument();
    });
  });

  it('should show radiology investigations table when patient has investigations', async () => {
    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      mockBundleWithMultipleInvestigations,
    );

    render(renderRadiologyInvestigationTable());

    await waitFor(() => {
      expect(screen.getByText('Chest X-Ray')).toBeInTheDocument();
      expect(screen.getByText('CT Scan')).toBeInTheDocument();
      expect(screen.getByText('Urgent')).toBeInTheDocument();
      expect(screen.getByText('Dr. Smith')).toBeInTheDocument();
      expect(screen.getByText('Dr. Johnson')).toBeInTheDocument();
    });
  });

  it('should render pacs result link when imaging studies with available status exist and pacsViewerUrl is configured', async () => {
    const mockBundleWithImagingStudies =
      createMockBundleWithServiceRequestAndImagingStudy(
        createMockServiceRequest({
          id: 'investigation-1',
          code: { text: 'Chest X-Ray' },
          priority: 'stat',
          requester: { display: 'Dr. Smith' },
          occurrencePeriod: { start: '2023-12-01T10:30:00.000Z' },
        }),
        [
          createMockImagingStudy({
            id: 'study-1',
            status: 'available',
            basedOn: [{ reference: 'ServiceRequest/investigation-1' }],
            identifier: [
              {
                system: 'urn:dicom:uid',
                value: '1.2.840.113619.2.55.3.1',
              },
            ],
          }),
          createMockImagingStudy({
            id: 'study-2',
            status: 'available',
            basedOn: [{ reference: 'ServiceRequest/investigation-1' }],
            identifier: [
              {
                system: 'urn:dicom:uid',
                value: '1.2.840.113619.2.55.3.2',
              },
            ],
          }),
        ],
      );

    mockGetCategoryUuidFromOrderTypes.mockResolvedValue(mockCategoryUuid);
    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      mockBundleWithImagingStudies,
    );

    render(
      renderRadiologyInvestigationTable({
        orderType: 'Radiology Order',
        pacsViewerUrl:
          'http://pacs.example.com/viewer?study={{StudyInstanceUIDs}}',
      }),
    );

    await waitFor(() => {
      expect(
        screen.getByTestId('investigation-1-result-link-0-test-id'),
      ).toBeInTheDocument();
      expect(
        screen.getByTestId('investigation-1-result-link-1-test-id'),
      ).toBeInTheDocument();
    });

    const firstLink = screen.getByTestId(
      'investigation-1-result-link-0-test-id',
    );
    await userEvent.click(firstLink);

    expect(mockDispatchAuditEvent).toHaveBeenCalledWith({
      eventType: 'VIEWED_RADIOLOGY_RESULTS',
      patientUuid: 'test-patient-uuid',
    });
  });

  it('should render "View Report" link when investigation has reportId', async () => {
    const mockBundleWithReport =
      createMockBundleWithServiceRequestAndImagingStudy(
        createMockServiceRequest({
          id: 'investigation-1',
          code: { text: 'Chest X-Ray' },
          priority: 'stat',
          status: 'completed',
          requester: { display: 'Dr. Smith' },
          occurrencePeriod: { start: '2023-12-01T10:30:00.000Z' },
        }),
        [],
      );

    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      mockBundleWithReport,
    );
    mockGetDiagnosticReports.mockResolvedValue({
      resourceType: 'Bundle',
      type: 'searchset',
      entry: [
        {
          resource: {
            resourceType: 'DiagnosticReport',
            id: 'report-123',
            status: 'final',
            code: { text: 'Chest X-Ray' },
            basedOn: [{ reference: 'ServiceRequest/investigation-1' }],
            resultsInterpreter: [{ display: 'Dr. Radiologist' }],
            issued: '2023-12-02T14:30:00.000Z',
          } as any,
        },
      ],
    });

    render(renderRadiologyInvestigationTable());

    await waitFor(() => {
      expect(
        screen.getByTestId('investigation-1-view-report-link-test-id'),
      ).toBeInTheDocument();
      expect(screen.getByText('View Report')).toBeInTheDocument();
    });
  });

  it('should open modal when "View Report" link is clicked', async () => {
    const mockBundleWithReport =
      createMockBundleWithServiceRequestAndImagingStudy(
        createMockServiceRequest({
          id: 'investigation-1',
          code: { text: 'Chest X-Ray' },
          priority: 'stat',
          status: 'completed',
          requester: { display: 'Dr. Smith' },
          occurrencePeriod: { start: '2023-12-01T10:30:00.000Z' },
        }),
        [],
      );

    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      mockBundleWithReport,
    );
    mockGetDiagnosticReports.mockResolvedValue({
      resourceType: 'Bundle',
      type: 'searchset',
      entry: [
        {
          resource: {
            resourceType: 'DiagnosticReport',
            id: 'report-123',
            status: 'final',
            code: { text: 'Chest X-Ray' },
            basedOn: [{ reference: 'ServiceRequest/investigation-1' }],
            resultsInterpreter: [{ display: 'Dr. Radiologist' }],
            issued: '2023-12-02T14:30:00.000Z',
          } as any,
        },
      ],
    });

    render(renderRadiologyInvestigationTable());

    await waitFor(() => {
      expect(
        screen.getByTestId('investigation-1-view-report-link-test-id'),
      ).toBeInTheDocument();
    });

    const viewReportLink = screen.getByTestId(
      'investigation-1-view-report-link-test-id',
    );
    await userEvent.click(viewReportLink);

    await waitFor(() => {
      expect(screen.getByTestId('diagnostic-report-modal')).toBeInTheDocument();
    });
    expect(mockDispatchAuditEvent).toHaveBeenCalledWith({
      eventType: 'VIEWED_RADIOLOGY_RESULTS',
      patientUuid: 'test-patient-uuid',
    });
  });

  it('should not render "View Report" link when investigation has no reportId', async () => {
    const mockBundleWithoutReport =
      createMockBundleWithServiceRequestAndImagingStudy(
        createMockServiceRequest({
          id: 'investigation-1',
          code: { text: 'Chest X-Ray' },
          priority: 'routine',
          status: 'active',
          requester: { display: 'Dr. Smith' },
          occurrencePeriod: { start: '2023-12-01T10:30:00.000Z' },
        }),
        [],
      );

    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      mockBundleWithoutReport,
    );

    render(renderRadiologyInvestigationTable());

    await waitFor(() => {
      expect(screen.getByText('Chest X-Ray')).toBeInTheDocument();
    });

    expect(
      screen.queryByTestId('investigation-1-view-report-link-test-id'),
    ).not.toBeInTheDocument();
  });

  it('should render "View Quality Assessment" link when investigation has both imagingStudy and reportId', async () => {
    const mockBundleWithImagingStudyAndReport =
      createMockBundleWithServiceRequestAndImagingStudy(
        createMockServiceRequest({
          id: 'investigation-1',
          code: { text: 'Chest X-Ray' },
          priority: 'stat',
          status: 'completed',
          requester: { display: 'Dr. Smith' },
          occurrencePeriod: { start: '2023-12-01T10:30:00.000Z' },
        }),
        [
          createMockImagingStudy({
            id: 'study-1',
            status: 'available',
            basedOn: [{ reference: 'ServiceRequest/investigation-1' }],
          }),
        ],
      );

    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      mockBundleWithImagingStudyAndReport,
    );
    mockGetDiagnosticReports.mockResolvedValue({
      resourceType: 'Bundle',
      type: 'searchset',
      entry: [
        {
          resource: {
            resourceType: 'DiagnosticReport',
            id: 'report-123',
            status: 'final',
            code: { text: 'Chest X-Ray' },
            basedOn: [{ reference: 'ServiceRequest/investigation-1' }],
            resultsInterpreter: [{ display: 'Dr. Radiologist' }],
            issued: '2023-12-02T14:30:00.000Z',
          } as any,
        },
      ],
    });

    render(renderRadiologyInvestigationTable());

    await waitFor(() => {
      expect(
        screen.getByTestId('investigation-1-view-qa-link-test-id'),
      ).toBeInTheDocument();
      expect(screen.getByText('View Quality Assessment')).toBeInTheDocument();
    });
  });

  it('should not render "View Quality Assessment" link when investigation has imagingStudy but no reportId', async () => {
    const mockBundleWithImagingStudyOnly =
      createMockBundleWithServiceRequestAndImagingStudy(
        createMockServiceRequest({
          id: 'investigation-1',
          code: { text: 'Chest X-Ray' },
          priority: 'routine',
          status: 'active',
          requester: { display: 'Dr. Smith' },
          occurrencePeriod: { start: '2023-12-01T10:30:00.000Z' },
        }),
        [
          createMockImagingStudy({
            id: 'study-1',
            status: 'available',
            basedOn: [{ reference: 'ServiceRequest/investigation-1' }],
          }),
        ],
      );

    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      mockBundleWithImagingStudyOnly,
    );

    render(renderRadiologyInvestigationTable());

    await waitFor(() => {
      expect(screen.getByText('Chest X-Ray')).toBeInTheDocument();
    });

    expect(
      screen.queryByTestId('investigation-1-view-qa-link-test-id'),
    ).not.toBeInTheDocument();
  });

  it('should open quality assessment modal when "View Quality Assessment" link is clicked', async () => {
    const mockBundleWithImagingStudyAndReport =
      createMockBundleWithServiceRequestAndImagingStudy(
        createMockServiceRequest({
          id: 'investigation-1',
          code: { text: 'Chest X-Ray' },
          priority: 'stat',
          status: 'completed',
          requester: { display: 'Dr. Smith' },
          occurrencePeriod: { start: '2023-12-01T10:30:00.000Z' },
        }),
        [
          createMockImagingStudy({
            id: 'study-1',
            status: 'available',
            basedOn: [{ reference: 'ServiceRequest/investigation-1' }],
          }),
        ],
      );

    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      mockBundleWithImagingStudyAndReport,
    );
    mockGetDiagnosticReports.mockResolvedValue({
      resourceType: 'Bundle',
      type: 'searchset',
      entry: [
        {
          resource: {
            resourceType: 'DiagnosticReport',
            id: 'report-123',
            status: 'final',
            code: { text: 'Chest X-Ray' },
            basedOn: [{ reference: 'ServiceRequest/investigation-1' }],
            resultsInterpreter: [{ display: 'Dr. Radiologist' }],
            issued: '2023-12-02T14:30:00.000Z',
          } as any,
        },
      ],
    });

    render(renderRadiologyInvestigationTable());

    await waitFor(() => {
      expect(
        screen.getByTestId('investigation-1-view-qa-link-test-id'),
      ).toBeInTheDocument();
    });

    const viewQALink = screen.getByTestId(
      'investigation-1-view-qa-link-test-id',
    );
    await userEvent.click(viewQALink);

    await waitFor(() => {
      expect(
        screen.getByTestId('quality-assessment-modal'),
      ).toBeInTheDocument();
      expect(screen.getByText('Chest X-Ray')).toBeInTheDocument();
      expect(
        screen.getByTestId('quality-assessment-test-id'),
      ).toBeInTheDocument();
      expect(screen.getByText('Imaging Study ID: study-1')).toBeInTheDocument();
      expect(mockDispatchAuditEvent).toHaveBeenCalledWith({
        eventType: 'VIEWED_RADIOLOGY_RESULTS',
        patientUuid: 'test-patient-uuid',
      });
    });
  });

  it('should fetch diagnostic reports only for opened accordion', async () => {
    const mockBundleWithTwoDateGroups = {
      resourceType: 'Bundle' as const,
      type: 'searchset' as const,
      entry: [
        {
          resource: createMockServiceRequest({
            id: 'investigation-1',
            code: { text: 'Chest X-Ray' },
            priority: 'stat',
            status: 'completed',
            requester: { display: 'Dr. Smith' },
            occurrencePeriod: { start: '2023-12-01T10:30:00.000Z' },
          }),
        },
        {
          resource: createMockServiceRequest({
            id: 'investigation-2',
            code: { text: 'CT Scan' },
            priority: 'routine',
            status: 'completed',
            requester: { display: 'Dr. Johnson' },
            occurrencePeriod: { start: '2023-12-02T14:15:00.000Z' },
          }),
        },
      ],
    };

    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      mockBundleWithTwoDateGroups,
    );

    mockGetDiagnosticReports.mockResolvedValue({
      resourceType: 'Bundle',
      type: 'searchset',
      entry: [],
    });

    render(renderRadiologyInvestigationTable());

    await waitFor(() => {
      expect(screen.getByText('Chest X-Ray')).toBeInTheDocument();
    });

    expect(mockGetDiagnosticReports).toHaveBeenCalledTimes(1);
    expect(mockGetDiagnosticReports).toHaveBeenCalledWith('test-patient-uuid', [
      'investigation-2',
    ]);
  });

  it('should not refetch diagnostic reports for previously opened accordion', async () => {
    const mockBundleWithTwoDateGroups = {
      resourceType: 'Bundle' as const,
      type: 'searchset' as const,
      entry: [
        {
          resource: createMockServiceRequest({
            id: 'investigation-1',
            code: { text: 'Chest X-Ray' },
            priority: 'stat',
            status: 'completed',
            requester: { display: 'Dr. Smith' },
            occurrencePeriod: { start: '2023-12-01T10:30:00.000Z' },
          }),
        },
        {
          resource: createMockServiceRequest({
            id: 'investigation-2',
            code: { text: 'CT Scan' },
            priority: 'routine',
            status: 'completed',
            requester: { display: 'Dr. Johnson' },
            occurrencePeriod: { start: '2023-12-02T14:15:00.000Z' },
          }),
        },
      ],
    };

    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      mockBundleWithTwoDateGroups,
    );

    mockGetDiagnosticReports.mockResolvedValue({
      resourceType: 'Bundle',
      type: 'searchset',
      entry: [
        {
          resource: {
            resourceType: 'DiagnosticReport',
            id: 'report-1',
            status: 'final',
            code: { text: 'Chest X-Ray' },
            basedOn: [{ reference: 'ServiceRequest/investigation-1' }],
            performer: [{ display: 'Dr. Radiologist' }],
            issued: '2023-12-01T14:30:00.000Z',
          } as any,
        },
        {
          resource: {
            resourceType: 'DiagnosticReport',
            id: 'report-2',
            status: 'final',
            code: { text: 'CT Scan' },
            basedOn: [{ reference: 'ServiceRequest/investigation-2' }],
            performer: [{ display: 'Dr. Radiologist' }],
            issued: '2023-12-02T16:00:00.000Z',
          } as any,
        },
      ],
    });

    render(renderRadiologyInvestigationTable());

    await waitFor(() => {
      expect(screen.getByText('Chest X-Ray')).toBeInTheDocument();
      expect(
        screen.getByTestId('investigation-1-view-report-link-test-id'),
      ).toBeInTheDocument();
    });

    const accordionHeaders = screen.getAllByTestId('accordian-table-title');
    await userEvent.click(accordionHeaders[1]);

    await waitFor(() => {
      expect(
        screen.getByTestId('investigation-2-view-report-link-test-id'),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByTestId('investigation-1-view-report-link-test-id'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('investigation-2-view-report-link-test-id'),
    ).toBeInTheDocument();
  });

  it('should sort investigations by date in descending order (most recent first)', async () => {
    const mockBundleWithDifferentDates = {
      resourceType: 'Bundle' as const,
      type: 'searchset' as const,
      entry: [
        {
          resource: createMockServiceRequest({
            id: 'investigation-1',
            code: { text: 'Old Investigation' },
            priority: 'routine',
            requester: { display: 'Dr. Smith' },
            occurrencePeriod: { start: '2023-12-01T10:00:00.000Z' },
          }),
        },
        {
          resource: createMockServiceRequest({
            id: 'investigation-2',
            code: { text: 'Recent Investigation' },
            priority: 'routine',
            requester: { display: 'Dr. Johnson' },
            occurrencePeriod: { start: '2023-12-03T10:00:00.000Z' },
          }),
        },
        {
          resource: createMockServiceRequest({
            id: 'investigation-3',
            code: { text: 'Middle Investigation' },
            priority: 'routine',
            requester: { display: 'Dr. Brown' },
            occurrencePeriod: { start: '2023-12-02T10:00:00.000Z' },
          }),
        },
      ],
    };

    mockGetCategoryUuidFromOrderTypes.mockResolvedValue(mockCategoryUuid);
    mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
      mockBundleWithDifferentDates,
    );

    render(
      renderRadiologyInvestigationTable({
        orderType: 'Radiology Order',
        viewReportsCombined: true,
      }),
    );

    await waitFor(() => {
      expect(screen.getByText('Recent Investigation')).toBeInTheDocument();
    });

    const accordions = screen.getAllByTestId('accordian-table-title');
    expect(accordions[0]).toHaveTextContent('12/03/2023');
    expect(accordions[1]).toHaveTextContent('12/02/2023');
    expect(accordions[2]).toHaveTextContent('12/01/2023');
  });

  describe('Accessibility', () => {
    it('passes accessibility tests with data', async () => {
      mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
        mockBundleWithMultipleInvestigations,
      );

      const { container } = render(renderRadiologyInvestigationTable());

      await waitFor(() => {
        expect(screen.getByText('Chest X-Ray')).toBeInTheDocument();
      });

      await act(async () => {
        const results = await axe(container);
        expect(results).toHaveNoViolations();
      });
    });
  });

  describe('consultation saved event subscription', () => {
    it('registers consultation saved event listener', async () => {
      mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
        mockBundleWithMultipleInvestigations,
      );

      render(renderRadiologyInvestigationTable());

      await waitFor(() => {
        expect(mockUseSubscribeConsultationSaved).toHaveBeenCalled();
      });
    });

    it('refetches data when consultation saved event is triggered with matching category', async () => {
      let eventCallback: (payload: any) => void = () => {};
      mockUseSubscribeConsultationSaved.mockImplementation((callback) => {
        eventCallback = callback;
      });

      mockGetCategoryUuidFromOrderTypes.mockResolvedValue(mockCategoryUuid);
      mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
        mockBundleWithMultipleInvestigations,
      );

      render(
        renderRadiologyInvestigationTable({
          orderType: 'Radiology Order',
        }),
      );

      await waitFor(() => {
        expect(screen.getByText('Chest X-Ray')).toBeInTheDocument();
      });

      mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockClear();

      eventCallback({
        patientUUID: 'test-patient-uuid',
        updatedResources: {
          conditions: false,
          allergies: false,
          medications: false,
          serviceRequests: { 'radiology order': true },
        },
      });

      await waitFor(() => {
        expect(
          mockGetPatientRadiologyInvestigationBundleWithImagingStudy,
        ).toHaveBeenCalled();
      });
    });

    it('does not refetch when event is for different patient', async () => {
      let eventCallback: (payload: any) => void = () => {};
      mockUseSubscribeConsultationSaved.mockImplementation((callback) => {
        eventCallback = callback;
      });

      mockGetCategoryUuidFromOrderTypes.mockResolvedValue(mockCategoryUuid);
      mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
        mockBundleWithMultipleInvestigations,
      );

      render(
        renderRadiologyInvestigationTable({
          orderType: 'Radiology Order',
        }),
      );

      await waitFor(() => {
        expect(screen.getByText('Chest X-Ray')).toBeInTheDocument();
      });

      mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockClear();

      eventCallback({
        patientUUID: 'different-patient',
        updatedResources: {
          conditions: false,
          allergies: false,
          medications: false,
          serviceRequests: { 'radiology order': true },
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(
        mockGetPatientRadiologyInvestigationBundleWithImagingStudy,
      ).not.toHaveBeenCalled();
    });

    it('does not refetch when different category was updated', async () => {
      let eventCallback: (payload: any) => void = () => {};
      mockUseSubscribeConsultationSaved.mockImplementation((callback) => {
        eventCallback = callback;
      });

      mockGetCategoryUuidFromOrderTypes.mockResolvedValue(mockCategoryUuid);
      mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
        mockBundleWithMultipleInvestigations,
      );

      render(
        renderRadiologyInvestigationTable({
          orderType: 'Radiology Order',
        }),
      );

      await waitFor(() => {
        expect(screen.getByText('Chest X-Ray')).toBeInTheDocument();
      });

      mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockClear();

      eventCallback({
        patientUUID: 'test-patient-uuid',
        updatedResources: {
          conditions: false,
          allergies: false,
          medications: false,
          serviceRequests: { 'lab order': true },
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(
        mockGetPatientRadiologyInvestigationBundleWithImagingStudy,
      ).not.toHaveBeenCalled();
    });
  });

  describe('cancel flow', () => {
    const CANCEL_PRIVILEGE = [
      { name: 'app:clinical:cancelOrder' },
    ] as UserPrivilege[];
    const CANCEL_ACTION = {
      label: 'CANCEL_ACTION_LABEL',
      type: 'cancel',
      encounterType: 'Consultation',
      requiredPrivilege: ['app:clinical:cancelOrder'],
    };
    const DEFAULT_CONFIG = {
      orderType: 'Radiology order',
      groupLinkedOrders: true,
      actions: [CANCEL_ACTION],
    };
    const cancellationRecord = createMockServiceRequest({
      id: 'cancel-record',
      status: 'completed',
      replaces: [{ reference: 'ServiceRequest/order-1' }],
      reasonCode: [{ text: 'Duplicate order' }],
      note: [{ text: 'ordered twice' }],
      requester: { display: 'Sarah Johnson' },
      authoredOn: '2026-11-27T12:10:48+00:00',
    });

    const mockOrders = (...orders: ServiceRequest[]) => {
      const bundle: Bundle = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: orders.map((resource) => ({ resource })),
      };
      mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
        bundle,
      );
    };

    const renderWithPrivileges = (
      privileges: UserPrivilege[] = CANCEL_PRIVILEGE,
      config: Record<string, unknown> = DEFAULT_CONFIG,
    ) =>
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
          {renderRadiologyInvestigationTable(config)}
        </UserPrivilegeContext.Provider>,
      );

    const openTooltipLines = async (orderId: string) => {
      await userEvent.click(
        within(
          await screen.findByTestId(`${orderId}-cancellation-tooltip`),
        ).getByRole('button'),
      );
      return Array.from(
        (await screen.findByTestId(`${orderId}-cancellation-details`)).children,
      ).map((line) => line.textContent);
    };

    beforeEach(() => {
      (getCancellationRecord as jest.Mock).mockResolvedValue(undefined);
    });

    it('should opens the cancel panel for the order using the configured label and encounter type', async () => {
      mockOrders(createMockServiceRequest({ id: 'order-1' }));
      renderWithPrivileges(CANCEL_PRIVILEGE, {
        ...DEFAULT_CONFIG,
        actions: [
          {
            ...CANCEL_ACTION,
            label: 'CUSTOM_CANCEL_LABEL',
            encounterType: 'Radiology Cancel',
          },
        ],
      });

      await userEvent.click(await screen.findByTestId('order-1-actions-menu'));
      expect(screen.getByText('CUSTOM_CANCEL_LABEL')).toBeInTheDocument();
      await userEvent.click(screen.getByTestId('order-1-action-cancel'));

      expect(dispatchConsultationStart).toHaveBeenCalledWith({
        context: { encounterType: 'Radiology Cancel' },
        action: {
          type: 'delete',
          resources: [
            expect.objectContaining({
              resourceType: 'ServiceRequest',
              id: 'order-1',
              code: { text: 'Chest X-Ray' },
            }),
          ],
        },
      });
    });

    it.each([
      [
        'the user lacks the cancel privilege',
        [{ name: 'something:else' }] as UserPrivilege[],
        DEFAULT_CONFIG,
      ],
      [
        'no cancel action is configured',
        CANCEL_PRIVILEGE,
        { orderType: 'Radiology order', groupLinkedOrders: true },
      ],
    ])(
      'should hide the Actions column when %s',
      async (_, privileges, config) => {
        mockOrders(createMockServiceRequest({ id: 'order-1' }));
        renderWithPrivileges(privileges, config);

        await screen.findByText('Chest X-Ray');
        expect(screen.queryByText('ACTIONS')).not.toBeInTheDocument();
      },
    );

    it.each(['completed', 'revoked'] as const)(
      'should offer no Cancel for a %s order',
      async (status) => {
        mockOrders(createMockServiceRequest({ id: 'order-1', status }));
        renderWithPrivileges();

        await screen.findByText('ACTIONS');
        expect(
          screen.queryByTestId('order-1-actions-menu'),
        ).not.toBeInTheDocument();
      },
    );

    it('should offer Cancel only on the parent of a linked retake or additional order', async () => {
      mockOrders(
        createMockServiceRequest({ id: 'parent-1' }),
        createMockServiceRequest({
          id: 'retake-1',
          basedOn: [{ reference: 'ServiceRequest/parent-1' }],
        }),
      );
      renderWithPrivileges();

      expect(
        await screen.findByTestId('parent-1-actions-menu'),
      ).toBeInTheDocument();
      expect(
        screen.queryByTestId('retake-1-actions-menu'),
      ).not.toBeInTheDocument();
    });

    it('should still offers Cancel for a CSP (billing exempt) order', async () => {
      mockOrders(
        createMockServiceRequest({
          id: 'csp-1',
          extension: [
            {
              url: 'http://fhir.bahmni.org/ext/service-request/isbillingexempt',
              valueBoolean: true,
            },
          ],
        }),
      );
      renderWithPrivileges();

      expect(
        await screen.findByTestId('csp-1-actions-menu'),
      ).toBeInTheDocument();
    });

    it('should shows the reason, note and who cancelled from the record in the list without fetching it', async () => {
      mockOrders(
        createMockServiceRequest({ id: 'order-1', status: 'revoked' }),
        cancellationRecord,
      );
      renderWithPrivileges();

      expect(await openTooltipLines('order-1')).toEqual([
        'ORDER_CANCELLATION_NOTE',
        'Duplicate order',
        'ordered twice',
        expect.stringMatching(/ORDER_CANCELLED_BY Sarah Johnson$/),
      ]);
      expect(getCancellationRecord).not.toHaveBeenCalled();
    });

    it('should shows the note captured at ordering before the cancellation note', async () => {
      mockOrders(
        createMockServiceRequest({
          id: 'order-1',
          status: 'revoked',
          note: [{ text: 'please prepare patient' }],
        }),
      );
      (getCancellationRecord as jest.Mock).mockResolvedValue(
        cancellationRecord,
      );
      renderWithPrivileges();

      expect(await openTooltipLines('order-1')).toEqual([
        'please prepare patient',
        'ORDER_CANCELLATION_NOTE',
        'Duplicate order',
        'ordered twice',
        expect.stringMatching(/ORDER_CANCELLED_BY Sarah Johnson$/),
      ]);
    });

    it("should shows no cancellation tooltip but keeps the order's own note when there is no cancellation record", async () => {
      mockOrders(
        createMockServiceRequest({
          id: 'order-1',
          status: 'revoked',
          note: [{ text: 'please prepare patient' }],
        }),
      );
      renderWithPrivileges();

      await screen.findByTestId('order-1-status');
      await waitFor(() =>
        expect(getCancellationRecord).toHaveBeenCalledWith('order-1'),
      );
      expect(
        screen.queryByTestId('order-1-cancellation-tooltip'),
      ).not.toBeInTheDocument();
      expect(
        screen.getByTestId('order-1-test-name-test-id').querySelector('svg, i'),
      ).not.toBeNull();
    });
  });

  describe('Configuration Scenarios', () => {
    it.each([
      { groupLinkedOrders: true, showInlineReport: true },
      { groupLinkedOrders: true, showInlineReport: false },
      { groupLinkedOrders: false, showInlineReport: true },
      { groupLinkedOrders: false, showInlineReport: false },
    ])(
      'groupLinkedOrders=$groupLinkedOrders, showInlineReport=$showInlineReport',
      async ({ groupLinkedOrders, showInlineReport }) => {
        const isExpandable = groupLinkedOrders || showInlineReport;
        const hasOrderedOnColumn = groupLinkedOrders;
        const hasViewReportLink = !showInlineReport;
        const investigationId =
          groupLinkedOrders && !showInlineReport
            ? 'primary-order'
            : 'investigation-1';

        const mockBundleWithReport =
          createMockBundleWithServiceRequestAndImagingStudy(
            createMockServiceRequest({
              id: investigationId,
              code: { text: 'Chest X-Ray' },
              status: 'completed',
              requester: { display: 'Dr. Smith' },
              occurrencePeriod: { start: '2023-12-01T10:30:00.000Z' },
            }),
            [],
          );

        mockGetPatientRadiologyInvestigationBundleWithImagingStudy.mockResolvedValue(
          mockBundleWithReport,
        );
        mockGetDiagnosticReports.mockResolvedValue({
          resourceType: 'Bundle',
          type: 'searchset',
          entry: [
            {
              resource: {
                resourceType: 'DiagnosticReport',
                id: 'report-123',
                status: 'final',
                code: { text: 'Chest X-Ray' },
                basedOn: [{ reference: `ServiceRequest/${investigationId}` }],
                resultsInterpreter: [{ display: 'Dr. Radiologist' }],
                issued: '2023-12-02T14:30:00.000Z',
              } as any,
            },
          ],
        });

        render(
          renderRadiologyInvestigationTable({
            orderType: 'Radiology Order',
            groupLinkedOrders,
            showInlineReport,
          }),
        );

        await waitFor(() => {
          expect(!!screen.queryByText('Ordered On')).toBe(hasOrderedOnColumn);

          const tableTestId = isExpandable
            ? 'radiology-investigations-expandable-table-12/01/2023'
            : 'radiology-investigations-table-12/01/2023';
          expect(screen.getByTestId(tableTestId)).toBeInTheDocument();

          const viewReportLinkTestId = `${investigationId}-view-report-link-test-id`;
          expect(!!screen.queryByTestId(viewReportLinkTestId)).toBe(
            hasViewReportLink,
          );
        });
      },
    );
  });
});
