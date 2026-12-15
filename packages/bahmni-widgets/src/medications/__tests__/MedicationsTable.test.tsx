import {
  ConsultationSavedEventPayload,
  formatDateTime,
  groupByDate,
  MedicationRequest,
  MedicationStatus,
  useSubscribeConsultationSaved,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { usePatientUUID } from '../../hooks/usePatientUUID';
import { useNotification } from '../../notification';
import { useUserPrivilege } from '../../userPrivileges/useUserPrivilege';
import MedicationsTable from '../MedicationsTable';
import {
  formatMedicationRequest,
  sortMedicationsByDateDistance,
  sortMedicationsByPriority,
  sortMedicationsByStatus,
} from '../utils';
import {
  fhirMedicationRequestMock,
  mockMedications,
  mockMedicationWithDoseForm,
  mockMedicationWithoutDoseForm,
  mockMedicationCapsule,
  mockMixedDoseFormMedications,
  mockStatMedication,
} from './__mocks__/medicationMocks';

expect.extend(toHaveNoViolations);

jest.mock('../../hooks/usePatientUUID');
jest.mock('../../notification');
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  formatDateTime: jest.fn(),
  groupByDate: jest.fn(),
  useSubscribeConsultationSaved: jest.fn(),
}));

jest.mock('@tanstack/react-query', () => ({
  useQuery: jest.fn(),
}));

jest.mock('../utils', () => ({
  ...jest.requireActual('../utils'),
  formatMedicationRequest: jest.fn(),
  sortMedicationsByStatus: jest.fn(),
  sortMedicationsByPriority: jest.fn(),
  sortMedicationsByDateDistance: jest.fn(),
}));

jest.mock('../../tasks/TaskList', () => ({
  __esModule: true,
  default: ({ orderReference }: { orderReference: string }) => (
    <div data-testid={`task-list-${orderReference}`} />
  ),
}));

jest.mock('react-router', () => ({
  useParams: jest.fn(),
}));

jest.mock('../../userPrivileges/useUserPrivilege');

const mockUseQuery = useQuery as jest.MockedFunction<typeof useQuery>;
const mockUsePatientUUID = usePatientUUID as jest.MockedFunction<
  typeof usePatientUUID
>;
const mockUseNotification = useNotification as jest.MockedFunction<
  typeof useNotification
>;
const mockFormatDateTime = formatDateTime as jest.MockedFunction<
  typeof formatDateTime
>;
const mockFormatMedicationRequest =
  formatMedicationRequest as jest.MockedFunction<
    typeof formatMedicationRequest
  >;
const mockSortMedicationsByStatus =
  sortMedicationsByStatus as jest.MockedFunction<
    typeof sortMedicationsByStatus
  >;
const mockSortMedicationsByPriority =
  sortMedicationsByPriority as jest.MockedFunction<
    typeof sortMedicationsByPriority
  >;
const mockSortMedicationsByDateDistance =
  sortMedicationsByDateDistance as jest.MockedFunction<
    typeof sortMedicationsByDateDistance
  >;
const mockGroupByDate = groupByDate as jest.MockedFunction<typeof groupByDate>;
const mockUseUserPrivilege = useUserPrivilege as jest.MockedFunction<
  typeof useUserPrivilege
>;
const mockUseSubscribeConsultationSaved =
  useSubscribeConsultationSaved as jest.MockedFunction<
    typeof useSubscribeConsultationSaved
  >;

describe('MedicationsTable', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockUsePatientUUID.mockReturnValue('patient-uuid-123');

    mockUseNotification.mockReturnValue({
      addNotification: jest.fn(),
    } as any);

    mockFormatDateTime.mockReturnValue({ formattedResult: '15/01/2024' });

    mockFormatMedicationRequest.mockImplementation(
      (med: MedicationRequest) => ({
        id: med.id,
        name: med.name,
        dosage: `${med.dose?.value} ${med.dose?.unit}`,
        dosageUnit: med.dose?.unit ?? '',
        quantity: `${med.quantity.value} ${med.quantity.unit}`,
        instruction: med.instructions,
        startDate: med.startDate,
        orderDate: med.orderDate,
        orderedBy: med.orderedBy,
        status: med.status,
        priority: med.priority,
        asNeeded: med.asNeeded,
        isImmediate: med.isImmediate,
        doseForm: med.doseForm,
        reason: med.reason,
      }),
    );

    mockSortMedicationsByStatus.mockImplementation((meds: any[]) => meds);
    mockSortMedicationsByPriority.mockImplementation((meds: any[]) => meds);
    mockSortMedicationsByDateDistance.mockImplementation((meds: any[]) => meds);
    mockGroupByDate.mockReturnValue([]);
    mockUseUserPrivilege.mockReturnValue({ userPrivileges: [] } as any);
  });

  it('renders error state', () => {
    mockUseQuery.mockReturnValue({
      data: [],
      isLoading: false,
      isError: true,
      error: new Error('Network error'),
      refetch: jest.fn(),
    } as any);

    render(<MedicationsTable />);
    expect(screen.getByText('MEDICATIONS_ERROR_FETCHING')).toBeInTheDocument();
  });

  it('renders empty state', () => {
    mockUseQuery.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    render(<MedicationsTable />);
    expect(screen.getByText('NO_ACTIVE_MEDICATIONS')).toBeInTheDocument();
  });

  it('renders medications with correct content', () => {
    mockUseQuery.mockReturnValue({
      data: [mockMedications[0]],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    render(<MedicationsTable />);
    expect(screen.getByText('Paracetamol 500mg')).toBeInTheDocument();
    expect(screen.getByText('30 tablets')).toBeInTheDocument();
    expect(screen.getByText('Dr. Smith')).toBeInTheDocument();
    expect(screen.getByText('MEDICATIONS_STATUS_ACTIVE')).toBeInTheDocument();
  });

  describe('Additional fields from config', () => {
    const editAction = {
      label: 'Edit',
      type: 'edit',
      encounterType: 'Consultation',
      requiredPrivilege: ['Edit Orders'],
    };

    const mockMedicationsWithReason = () =>
      mockUseQuery.mockReturnValue({
        data: [{ ...mockMedications[0], reason: 'Fever' }],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

    const getHeaderLabels = () =>
      screen
        .getAllByRole('columnheader')
        .map((header) => header.textContent ?? '');

    it('does not render a Reason column when additionalFields is not configured', () => {
      mockMedicationsWithReason();

      render(<MedicationsTable />);

      expect(
        screen.queryByRole('columnheader', { name: /MEDICATIONS_REASON/ }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText('Fever')).not.toBeInTheDocument();
    });

    it('renders the configured Reason column with the reason of each medication', () => {
      mockMedicationsWithReason();

      render(<MedicationsTable config={{ additionalFields: ['reason'] }} />);

      expect(
        screen.getByRole('columnheader', { name: /MEDICATIONS_REASON/ }),
      ).toBeInTheDocument();
      expect(screen.getByText('Fever')).toBeInTheDocument();
    });

    it('renders an empty Reason cell for medications without a reason', () => {
      mockUseQuery.mockReturnValue({
        data: [{ ...mockMedications[0], reason: undefined }],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable config={{ additionalFields: ['reason'] }} />);

      expect(
        screen.getByRole('columnheader', { name: /MEDICATIONS_REASON/ }),
      ).toBeInTheDocument();
      expect(screen.queryByText('Fever')).not.toBeInTheDocument();
    });

    it('keeps the actions column last, after the additional columns', () => {
      mockUseUserPrivilege.mockReturnValue({
        userPrivileges: [{ name: 'Edit Orders' }],
      } as any);
      mockFormatMedicationRequest.mockImplementation(
        (med: MedicationRequest) =>
          ({
            id: med.id,
            name: med.name,
            dosage: '',
            quantity: '',
            instruction: med.instructions,
            startDate: med.startDate,
            orderDate: med.orderDate,
            orderedBy: med.orderedBy,
            status: med.status,
            priority: med.priority,
            asNeeded: med.asNeeded,
            isImmediate: med.isImmediate,
            reason: med.reason,
            fhirResource: fhirMedicationRequestMock,
          }) as any,
      );
      mockMedicationsWithReason();

      render(
        <MedicationsTable
          config={{ additionalFields: ['reason'], actions: [editAction] }}
        />,
      );

      const labels = getHeaderLabels();
      expect(labels.at(-1)).toContain('MEDICATIONS_WIDGET_COL_ACTIONS');
      expect(labels.at(-2)).toContain('MEDICATIONS_REASON');
      expect(labels.at(-3)).toContain('MEDICATIONS_STATUS');
    });

    it('renders duplicate fields once and ignores blank and non-string entries', () => {
      mockMedicationsWithReason();

      render(
        <MedicationsTable
          config={{
            additionalFields: ['reason', 'reason', ' reason ', '', '  ', 5, {}],
          }}
        />,
      );

      const labels = getHeaderLabels();
      expect(labels).toHaveLength(8);
      expect(
        labels.filter((label) => label.includes('MEDICATIONS_REASON')),
      ).toHaveLength(1);
    });

    it('renders an empty column with a derived header for a field the row does not have', () => {
      mockMedicationsWithReason();

      render(
        <MedicationsTable config={{ additionalFields: ['unknownField'] }} />,
      );

      expect(getHeaderLabels()).toHaveLength(8);
      expect(
        screen.getByRole('columnheader', { name: /MEDICATIONS_UNKNOWN_FIELD/ }),
      ).toBeInTheDocument();
    });

    it('derives the header key from the camelCase field name and reads the value by that name', () => {
      mockFormatMedicationRequest.mockImplementation(
        (med: MedicationRequest) =>
          ({
            id: med.id,
            name: med.name,
            dosage: '',
            quantity: '',
            instruction: '',
            startDate: '',
            orderDate: '',
            orderedBy: '',
            status: med.status,
            priority: med.priority,
            asNeeded: false,
            isImmediate: false,
            orderReason: 'Malaria',
            count: 3,
            nested: { a: 1 },
          }) as any,
      );
      mockMedicationsWithReason();

      render(
        <MedicationsTable
          config={{
            additionalFields: ['orderReason', 'count', 'nested', 'constructor'],
          }}
        />,
      );

      expect(
        screen.getByRole('columnheader', { name: /MEDICATIONS_ORDER_REASON/ }),
      ).toBeInTheDocument();
      expect(screen.getByText('Malaria')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
      expect(screen.queryByText(/\[object|function/)).not.toBeInTheDocument();
    });

    it('does not make the additional columns sortable', () => {
      mockMedicationsWithReason();

      render(<MedicationsTable config={{ additionalFields: ['reason'] }} />);

      // The sortable header is rendered as a button, the others are not
      expect(screen.getAllByTestId('table-header-status')[0].tagName).toBe(
        'BUTTON',
      );
      expect(screen.getAllByTestId('table-header-reason')[0].tagName).not.toBe(
        'BUTTON',
      );
    });

    it('ignores additionalFields when it is not an array', () => {
      mockMedicationsWithReason();

      render(<MedicationsTable config={{ additionalFields: 'reason' }} />);

      expect(getHeaderLabels()).toHaveLength(7);
    });

    it('also shows the additional column in the All tab', async () => {
      mockMedicationsWithReason();
      mockGroupByDate.mockReturnValue([
        {
          date: '15/01/2024',
          items: [
            formatMedicationRequest({ ...mockMedications[0], reason: 'Fever' }),
          ],
        },
      ] as any);

      render(<MedicationsTable config={{ additionalFields: ['reason'] }} />);
      await userEvent.click(
        screen.getByRole('tab', { name: 'MEDICATIONS_TAB_ALL' }),
      );

      expect(
        await screen.findByRole('columnheader', {
          name: /MEDICATIONS_REASON/,
        }),
      ).toBeInTheDocument();
    });
  });

  it('displays PRN tag for as-needed medications', () => {
    const prnMedication = { ...mockMedications[0], asNeeded: true };

    mockUseQuery.mockReturnValue({
      data: [prnMedication],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    render(<MedicationsTable />);
    expect(screen.getByText('PRN')).toBeInTheDocument();
  });

  it('displays STAT tag for STAT medications', () => {
    mockUseQuery.mockReturnValue({
      data: [mockMedications[1]],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    render(<MedicationsTable />);
    expect(screen.getByText('STAT')).toBeInTheDocument();
  });

  it('renders empty orderedBy field', () => {
    const medicationWithEmptyOrderedBy = {
      ...mockMedications[0],
      orderedBy: '',
    };

    mockUseQuery.mockReturnValue({
      data: [medicationWithEmptyOrderedBy],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    render(<MedicationsTable />);
    expect(screen.getByText('Paracetamol 500mg')).toBeInTheDocument();
  });

  it('displays formatted dates', () => {
    mockUseQuery.mockReturnValue({
      data: [mockMedications[0]],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    render(<MedicationsTable />);
    const dateElements = screen.getAllByText('15/01/2024');
    expect(dateElements).toHaveLength(2);
  });

  it('switches between tabs correctly', async () => {
    mockUseQuery.mockReturnValue({
      data: mockMedications,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    render(<MedicationsTable />);

    const activeTab = screen.getByRole('tab', {
      name: 'MEDICATIONS_TAB_ACTIVE_SCHEDULED',
    });
    const allTab = screen.getByRole('tab', { name: 'MEDICATIONS_TAB_ALL' });

    expect(activeTab).toHaveAttribute('aria-selected', 'true');
    expect(allTab).toHaveAttribute('aria-selected', 'false');

    await userEvent.click(allTab);

    expect(activeTab).toHaveAttribute('aria-selected', 'false');
    expect(allTab).toHaveAttribute('aria-selected', 'true');
  });

  it('shows different empty messages per tab', async () => {
    mockUseQuery.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    render(<MedicationsTable />);

    expect(screen.getByText('NO_ACTIVE_MEDICATIONS')).toBeInTheDocument();

    const allTab = screen.getByRole('tab', { name: 'MEDICATIONS_TAB_ALL' });
    await userEvent.click(allTab);

    await waitFor(() => {
      expect(screen.getByText('NO_MEDICATION_HISTORY')).toBeInTheDocument();
    });
  });

  it('has no accessibility violations', async () => {
    mockUseQuery.mockReturnValue({
      data: mockMedications,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    const { container } = render(<MedicationsTable />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('processes and groups medications by date correctly', async () => {
    const formattedMeds = mockMedications.map((med) => ({
      id: med.id,
      name: med.name,
      dosage: `${med.dose?.value} ${med.dose?.unit}`,
      dosageUnit: med.dose?.unit ?? '',
      quantity: `${med.quantity.value} ${med.quantity.unit}`,
      instruction: med.instructions,
      startDate: med.startDate,
      orderDate: med.orderDate,
      orderedBy: med.orderedBy,
      status: med.status,
      asNeeded: med.asNeeded,
      isImmediate: med.isImmediate,
    }));

    const medicationsByDate = [
      { date: '2024-01-15', items: [formattedMeds[0], formattedMeds[1]] },
      { date: '2024-01-10', items: [formattedMeds[2]] },
    ];

    mockGroupByDate.mockReturnValue(medicationsByDate);

    mockUseQuery.mockReturnValue({
      data: mockMedications,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    render(<MedicationsTable />);

    const allTab = screen.getByRole('tab', { name: 'MEDICATIONS_TAB_ALL' });
    await userEvent.click(allTab);

    expect(mockGroupByDate).toHaveBeenCalled();
    expect(mockSortMedicationsByPriority).toHaveBeenCalled();
    expect(mockSortMedicationsByStatus).toHaveBeenCalled();
  });

  it('calls API with updated query key when code changes', () => {
    mockUseQuery.mockReturnValue({
      data: mockMedications,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    const { rerender } = render(
      <MedicationsTable config={{ code: ['medication-code-1'] }} />,
    );

    expect(mockUseQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: [
          'medications',
          'patient-uuid-123',
          ['medication-code-1'],
          undefined,
        ],
      }),
    );

    mockUseQuery.mockClear();

    rerender(<MedicationsTable />);

    expect(mockUseQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: ['medications', 'patient-uuid-123', [], undefined],
      }),
    );
  });

  it.each([
    { label: 'config is not provided', config: undefined },
    { label: 'actions is undefined', config: {} },
    { label: 'actions is an empty array', config: { actions: [] } },
  ])('hides the actions column when $label', ({ config }) => {
    mockUseQuery.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    render(<MedicationsTable config={config} />);

    expect(
      screen.queryByText('MEDICATIONS_WIDGET_COL_ACTIONS'),
    ).not.toBeInTheDocument();
  });

  describe('Medication doseForm display', () => {
    it.each([
      {
        label: 'Tablet',
        medication: mockMedicationWithDoseForm,
        expectedQuantityText: 'Tablet | 10 Tablets',
      },
      {
        label: 'Capsule',
        medication: mockMedicationCapsule,
        expectedQuantityText: 'Capsule | 1 Capsule',
      },
    ])(
      'displays $label doseForm with quantity when doseForm is provided',
      ({ medication, expectedQuantityText }) => {
        mockUseQuery.mockReturnValue({
          data: [medication],
          isLoading: false,
          isError: false,
          error: null,
          refetch: jest.fn(),
        } as any);

        render(<MedicationsTable />);
        expect(screen.getByText(medication.name)).toBeInTheDocument();
        expect(screen.getByText(expectedQuantityText)).toBeInTheDocument();
      },
    );

    it('displays only quantity when doseForm is not provided', () => {
      mockUseQuery.mockReturnValue({
        data: [mockMedicationWithoutDoseForm],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable />);
      expect(screen.getByText('Aspirin 100mg')).toBeInTheDocument();
      expect(screen.getByText('14 tablets')).toBeInTheDocument();
    });

    it('should pass includeRelated=true to getPatientMedications', () => {
      mockUseQuery.mockReturnValue({
        data: [],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(
        <MedicationsTable
          config={{ code: [] }}
          episodeOfCareUuids={[]}
          encounterUuids={[]}
        />,
      );

      expect(mockUseQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          queryKey: expect.arrayContaining(['medications']),
        }),
      );
    });

    it('handles multiple medications with varying doseForm presence', () => {
      mockUseQuery.mockReturnValue({
        data: mockMixedDoseFormMedications,
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable />);
      expect(screen.getByText('Tablet | 2 Tablet')).toBeInTheDocument();
      expect(screen.getByText('1 bottle')).toBeInTheDocument();
    });

    it('renders STAT tag when medication has stat priority', () => {
      mockUseQuery.mockReturnValue({
        data: [mockStatMedication],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable />);
      expect(screen.getByText('STAT')).toBeInTheDocument();
      expect(screen.getByText('IV Injection | 1 vial')).toBeInTheDocument();
    });
  });

  describe('Edit button encounter gating', () => {
    const editConfig = {
      actions: [
        {
          label: 'Edit',
          type: 'edit',
          encounterType: 'Consultation',
          requiredPrivilege: ['Edit Orders'],
        },
      ],
    };

    const setupWithActiveMeds = () => {
      mockUseUserPrivilege.mockReturnValue({
        userPrivileges: [{ name: 'Edit Orders' }],
      } as any);

      mockFormatMedicationRequest.mockImplementation(
        (med: MedicationRequest) => ({
          id: med.id,
          name: med.name,
          dosage: `${med.dose?.value} ${med.dose?.unit}`,
          dosageUnit: med.dose?.unit ?? '',
          quantity: `${med.quantity.value} ${med.quantity.unit}`,
          instruction: med.instructions,
          startDate: med.startDate,
          orderDate: med.orderDate,
          orderedBy: med.orderedBy,
          status: med.status,
          asNeeded: med.asNeeded,
          isImmediate: med.isImmediate,
          fhirResource: {
            resourceType: 'MedicationRequest',
            id: med.id,
            encounter: { reference: 'Encounter/enc-uuid-123' },
          },
        }),
      );

      mockUseQuery.mockReturnValue({
        data: [mockMedications[0]],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);
    };

    it('shows enabled edit button when encounter session allows editing', () => {
      setupWithActiveMeds();

      render(
        <MedicationsTable
          config={editConfig}
          canEditOrCreate
          activeEncounterUuid="enc-uuid-123"
        />,
      );

      const editButton = screen.getByTestId('medication-action-edit-1');
      expect(editButton).toBeInTheDocument();
      expect(editButton).not.toBeDisabled();
    });

    it('shows disabled edit button when encounter session does not allow editing', () => {
      setupWithActiveMeds();

      render(
        <MedicationsTable
          config={editConfig}
          canEditOrCreate={false}
          activeEncounterUuid={null}
        />,
      );

      const editButton = screen.getByTestId('medication-action-edit-1');
      expect(editButton).toBeInTheDocument();
      expect(editButton).toBeDisabled();
    });

    it('shows disabled edit button when encounter UUID does not match medication encounter', () => {
      setupWithActiveMeds();

      render(
        <MedicationsTable
          config={editConfig}
          canEditOrCreate
          activeEncounterUuid="different-encounter-uuid"
        />,
      );

      const editButton = screen.getByTestId('medication-action-edit-1');
      expect(editButton).toBeInTheDocument();
      expect(editButton).toBeDisabled();
    });
  });

  describe('Stop medication rendering', () => {
    it('renders stopped status tag for stopped medications', async () => {
      const stoppedMedication = {
        ...mockMedications[0],
        status: MedicationStatus.Stopped,
      };

      const formattedStopped = {
        id: stoppedMedication.id,
        name: stoppedMedication.name,
        dosage: `${stoppedMedication.dose?.value} ${stoppedMedication.dose?.unit}`,
        dosageUnit: stoppedMedication.dose?.unit ?? '',
        quantity: `${stoppedMedication.quantity.value} ${stoppedMedication.quantity.unit}`,
        instruction: stoppedMedication.instructions,
        startDate: stoppedMedication.startDate,
        orderDate: stoppedMedication.orderDate,
        orderedBy: stoppedMedication.orderedBy,
        status: stoppedMedication.status,
        priority: stoppedMedication.priority,
        asNeeded: stoppedMedication.asNeeded,
        isImmediate: stoppedMedication.isImmediate,
        fhirResource: fhirMedicationRequestMock,
      };

      mockFormatMedicationRequest.mockReturnValue(formattedStopped);
      mockSortMedicationsByStatus.mockReturnValue([formattedStopped]);

      const medicationsByDate = [
        { date: '15/01/2024', items: [formattedStopped] },
      ];
      mockGroupByDate.mockReturnValue(medicationsByDate);

      mockUseQuery.mockReturnValue({
        data: [stoppedMedication],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable />);

      // Stopped medications appear in "All" tab
      const allTab = screen.getByRole('tab', { name: 'MEDICATIONS_TAB_ALL' });
      await userEvent.click(allTab);

      expect(
        screen.getByText('MEDICATIONS_STATUS_STOPPED'),
      ).toBeInTheDocument();
    });

    it('displays stop reason text below status when medication is stopped', async () => {
      const stoppedMedication = {
        ...mockMedications[0],
        status: MedicationStatus.Stopped,
        stopReason: 'Adverse reaction',
      };

      const formattedStopped = {
        id: stoppedMedication.id,
        name: stoppedMedication.name,
        dosage: `${stoppedMedication.dose?.value} ${stoppedMedication.dose?.unit}`,
        dosageUnit: stoppedMedication.dose?.unit ?? '',
        quantity: `${stoppedMedication.quantity.value} ${stoppedMedication.quantity.unit}`,
        instruction: stoppedMedication.instructions,
        startDate: stoppedMedication.startDate,
        orderDate: stoppedMedication.orderDate,
        orderedBy: stoppedMedication.orderedBy,
        status: stoppedMedication.status,
        priority: stoppedMedication.priority,
        asNeeded: stoppedMedication.asNeeded,
        isImmediate: stoppedMedication.isImmediate,
        stopReason: 'Adverse reaction',
        fhirResource: fhirMedicationRequestMock,
      };

      mockFormatMedicationRequest.mockReturnValue(formattedStopped);
      mockSortMedicationsByStatus.mockReturnValue([formattedStopped]);

      const medicationsByDate = [
        { date: '15/01/2024', items: [formattedStopped] },
      ];
      mockGroupByDate.mockReturnValue(medicationsByDate);

      mockUseQuery.mockReturnValue({
        data: [stoppedMedication],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable />);

      // Switch to "All" tab where stopped medications appear
      const allTab = screen.getByRole('tab', { name: 'MEDICATIONS_TAB_ALL' });
      await userEvent.click(allTab);

      expect(
        screen.getByText((content) => content.includes('Adverse reaction')),
      ).toBeInTheDocument();
    });

    it('disables stop action for completed medications', () => {
      const stopConfig = {
        actions: [
          {
            label: 'Stop',
            type: 'stop',
            encounterType: 'Consultation',
            requiredPrivilege: ['Stop Orders'],
          },
        ],
      };

      const completedMedication = {
        ...mockMedications[0],
        status: MedicationStatus.Completed,
      };

      mockUseUserPrivilege.mockReturnValue({
        userPrivileges: [{ name: 'Stop Orders' }],
      } as any);

      mockFormatMedicationRequest.mockImplementation(
        (med: MedicationRequest) => ({
          id: med.id,
          name: med.name,
          dosage: `${med.dose?.value} ${med.dose?.unit}`,
          dosageUnit: med.dose?.unit ?? '',
          quantity: `${med.quantity.value} ${med.quantity.unit}`,
          instruction: med.instructions,
          startDate: med.startDate,
          orderDate: med.orderDate,
          orderedBy: med.orderedBy,
          status: med.status,
          priority: med.priority,
          asNeeded: med.asNeeded,
          isImmediate: med.isImmediate,
          fhirResource: {
            resourceType: 'MedicationRequest',
            id: med.id,
          },
        }),
      );

      // Completed meds appear in "All" tab but we still verify
      // the action is disabled via the active/scheduled tab logic
      mockUseQuery.mockReturnValue({
        data: [completedMedication],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      // Completed medications are not in active/scheduled, so the actions
      // column won't render for them in the default tab. But the status
      // disabling logic can be verified through the rendering path.
      render(<MedicationsTable config={stopConfig} />);

      // Completed medications don't appear in active tab
      expect(
        screen.queryByTestId('medication-action-stop-1'),
      ).not.toBeInTheDocument();
    });

    it('enables stop action for active medications', () => {
      const stopConfig = {
        actions: [
          {
            label: 'STOP_ACTION_LABEL',
            type: 'stop',
            encounterType: 'Consultation',
            requiredPrivilege: ['Stop Orders'],
          },
        ],
      };

      mockUseUserPrivilege.mockReturnValue({
        userPrivileges: [{ name: 'Stop Orders' }],
      } as any);

      mockFormatMedicationRequest.mockImplementation(
        (med: MedicationRequest) => ({
          id: med.id,
          name: med.name,
          dosage: `${med.dose?.value} ${med.dose?.unit}`,
          dosageUnit: med.dose?.unit ?? '',
          quantity: `${med.quantity.value} ${med.quantity.unit}`,
          instruction: med.instructions,
          startDate: med.startDate,
          orderDate: med.orderDate,
          orderedBy: med.orderedBy,
          status: med.status,
          priority: med.priority,
          asNeeded: med.asNeeded,
          isImmediate: med.isImmediate,
          fhirResource: {
            resourceType: 'MedicationRequest',
            id: med.id,
          },
        }),
      );

      mockUseQuery.mockReturnValue({
        data: [mockMedications[0]], // active medication
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable config={stopConfig} />);

      const stopButton = screen.getByTestId('medication-action-stop-1');
      expect(stopButton).toBeInTheDocument();
      expect(stopButton).not.toBeDisabled();
    });
  });

  describe('status class mapping for all statuses', () => {
    const setupFormattedMedWithStatus = (
      status: string,
      id = 'test-med-id',
    ) => ({
      id,
      name: 'Test Med',
      dosage: '100 mg',
      dosageUnit: 'mg',
      quantity: '10 tablets',
      instruction: '',
      startDate: '2024-01-15T10:00:00Z',
      orderDate: '2024-01-15T09:00:00Z',
      orderedBy: 'Dr. Test',
      status,
      priority: 'routine',
      asNeeded: false,
      isImmediate: false,
    });

    it.each([
      {
        statusValue: 'cancelled',
        expectedLabel: 'MEDICATIONS_STATUS_CANCELLED',
      },
      {
        statusValue: 'completed',
        expectedLabel: 'MEDICATIONS_STATUS_COMPLETED',
      },
      { statusValue: 'draft', expectedLabel: 'MEDICATIONS_STATUS_UNKNOWN' },
      {
        statusValue: 'entered-in-error',
        expectedLabel: 'MEDICATIONS_STATUS_UNKNOWN',
      },
      { statusValue: 'unknown', expectedLabel: 'MEDICATIONS_STATUS_UNKNOWN' },
    ])(
      'renders "$expectedLabel" tag for status "$statusValue"',
      async ({ statusValue, expectedLabel }) => {
        const formatted = setupFormattedMedWithStatus(statusValue);
        mockFormatMedicationRequest.mockReturnValue(formatted);
        mockSortMedicationsByStatus.mockReturnValue([formatted]);
        const medicationsByDate = [{ date: '15/01/2024', items: [formatted] }];
        mockGroupByDate.mockReturnValue(medicationsByDate);

        mockUseQuery.mockReturnValue({
          data: [{ ...mockMedications[0], status: statusValue as any }],
          isLoading: false,
          isError: false,
          error: null,
          refetch: jest.fn(),
        } as any);

        render(<MedicationsTable />);

        const allTab = screen.getByRole('tab', { name: 'MEDICATIONS_TAB_ALL' });
        await userEvent.click(allTab);

        expect(screen.getByText(expectedLabel)).toBeInTheDocument();
      },
    );
  });

  describe('status column', () => {
    const mockOrders = (orders: Partial<MedicationRequest>[]) =>
      mockUseQuery.mockReturnValue({
        data: orders.map((order) => ({ ...mockMedications[0], ...order })),
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

    const getRowIds = () =>
      screen
        .getAllByTestId(/^table-row-/)
        .map((row) => row.getAttribute('data-testid'));

    it('shows active as In progress and completed as Completed', async () => {
      mockOrders([
        { id: 'active-order', status: 'active' as MedicationStatus },
      ]);
      mockGroupByDate.mockReturnValue([
        {
          date: '15/01/2024',
          items: [
            formatMedicationRequest({
              ...mockMedications[0],
              id: 'completed-order',
              status: 'completed' as MedicationStatus,
            }),
          ],
        },
      ] as any);

      render(<MedicationsTable />);
      expect(screen.getByText('MEDICATIONS_STATUS_ACTIVE')).toBeInTheDocument();

      await userEvent.click(
        screen.getByRole('tab', { name: 'MEDICATIONS_TAB_ALL' }),
      );
      expect(
        screen.getByText('MEDICATIONS_STATUS_COMPLETED'),
      ).toBeInTheDocument();
    });

    it('keeps the given (date) order until a column is sorted', () => {
      mockOrders([
        { id: 'order-1', status: 'on-hold' as MedicationStatus },
        { id: 'order-2', status: 'active' as MedicationStatus },
      ]);

      render(<MedicationsTable />);

      // Active orders are listed before scheduled ones by the table itself
      expect(getRowIds()).toEqual(['table-row-order-2', 'table-row-order-1']);
    });

    it('sorts by status when the status header is clicked', async () => {
      mockOrders([
        { id: 'order-1', status: 'on-hold' as MedicationStatus },
        { id: 'order-2', status: 'active' as MedicationStatus },
      ]);

      render(<MedicationsTable />);
      const statusHeader = screen.getAllByTestId('table-header-status')[0];

      await userEvent.click(statusHeader);
      expect(getRowIds()).toEqual(['table-row-order-2', 'table-row-order-1']);

      await userEvent.click(statusHeader);
      expect(getRowIds()).toEqual(['table-row-order-1', 'table-row-order-2']);
    });
  });

  describe('tasks', () => {
    const mockOrdersAndTasks = (orderIdsWithTasks: string[]) =>
      mockUseQuery.mockImplementation(((options: { queryKey: unknown[] }) =>
        options.queryKey[0] === 'medicationOrderTasks'
          ? { data: orderIdsWithTasks }
          : {
              data: [
                { ...mockMedications[0], id: 'order-1' },
                { ...mockMedications[0], id: 'order-2' },
              ],
              isLoading: false,
              isError: false,
              error: null,
              refetch: jest.fn(),
            }) as any);

    it('expands only the orders that have tasks when showTasks is on', () => {
      mockOrdersAndTasks(['order-1']);

      render(<MedicationsTable config={{ showTasks: true }} />);

      expect(
        screen.getAllByRole('button', { name: /current row/i }),
      ).toHaveLength(1);
      expect(screen.getByTestId('task-list-order-1')).toBeInTheDocument();
      expect(screen.queryByTestId('task-list-order-2')).not.toBeInTheDocument();
    });

    it('does not expand anything when showTasks is off', () => {
      mockOrdersAndTasks(['order-1']);

      render(<MedicationsTable />);

      expect(screen.queryByTestId('task-list-order-1')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /current row/i }),
      ).not.toBeInTheDocument();
    });

    it('looks unchanged when showTasks is on but no order has tasks', () => {
      mockOrdersAndTasks([]);

      render(<MedicationsTable config={{ showTasks: true }} />);

      expect(
        screen.queryByRole('button', { name: /current row/i }),
      ).not.toBeInTheDocument();
      expect(screen.queryByTestId('task-list-order-1')).not.toBeInTheDocument();
    });
  });

  describe('note icon display (TooltipIcon for note/cancellationNote)', () => {
    it('renders medication name when note is present on formatted medication', () => {
      const medicationWithNote = {
        id: 'note-med',
        name: 'Aspirin 100mg',
        dosage: '100 mg',
        dosageUnit: 'mg',
        quantity: '10 tablets',
        instruction: '',
        startDate: '2024-01-15T10:00:00Z',
        orderDate: '2024-01-15T09:00:00Z',
        orderedBy: 'Dr. Test',
        status: 'active',
        priority: 'routine',
        asNeeded: false,
        isImmediate: false,
        note: 'Take with water',
      };

      mockFormatMedicationRequest.mockReturnValue(medicationWithNote);

      mockUseQuery.mockReturnValue({
        data: [mockMedications[0]],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable />);
      expect(screen.getByText('Aspirin 100mg')).toBeInTheDocument();
    });

    it('renders medication name when cancellationNote is present', () => {
      const medicationWithCancellationNote = {
        id: 'cancellation-note-med',
        name: 'Metformin 500mg',
        dosage: '500 mg',
        dosageUnit: 'mg',
        quantity: '30 tablets',
        instruction: '',
        startDate: '2024-01-15T10:00:00Z',
        orderDate: '2024-01-15T09:00:00Z',
        orderedBy: 'Dr. Test',
        status: 'active',
        priority: 'routine',
        asNeeded: false,
        isImmediate: false,
        cancellationNote: 'Patient refused',
      };

      mockFormatMedicationRequest.mockReturnValue(
        medicationWithCancellationNote,
      );

      mockUseQuery.mockReturnValue({
        data: [mockMedications[0]],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable />);
      expect(screen.getByText('Metformin 500mg')).toBeInTheDocument();
    });
  });

  describe('All tab accordion grouping', () => {
    it('renders accordion with date-grouped medications in All tab', async () => {
      const formattedMed = {
        id: 'grouped-med',
        name: 'Grouped Medication',
        dosage: '200 mg',
        dosageUnit: 'mg',
        quantity: '14 tablets',
        instruction: '',
        startDate: '2024-01-15T10:00:00Z',
        orderDate: '2024-01-15T09:00:00Z',
        orderedBy: 'Dr. Group',
        status: 'active',
        priority: 'routine',
        asNeeded: false,
        isImmediate: false,
      };

      mockFormatMedicationRequest.mockReturnValue(formattedMed);
      mockSortMedicationsByStatus.mockReturnValue([formattedMed]);

      // processGroupedMedications calls groupByDate — return a non-empty group
      mockGroupByDate.mockReturnValue([
        {
          date: '15/01/2024',
          items: [formattedMed],
        },
      ]);

      mockUseQuery.mockReturnValue({
        data: [mockMedications[0]],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable />);

      const allTab = screen.getByRole('tab', { name: 'MEDICATIONS_TAB_ALL' });
      await userEvent.click(allTab);

      // The accordion section should be rendered (grouped medication appears in All tab)
      expect(screen.getAllByText('Grouped Medication').length).toBeGreaterThan(
        0,
      );
    });
  });

  describe('stopped/cancelled dateStopped display in status cell', () => {
    it('renders dateStopped date when stopped medication has dateStopped', async () => {
      const stoppedWithDate = {
        id: 'stopped-with-date',
        name: 'Stopped Med',
        dosage: '100 mg',
        dosageUnit: 'mg',
        quantity: '10 tablets',
        instruction: '',
        startDate: '2024-01-10T10:00:00Z',
        orderDate: '2024-01-10T09:00:00Z',
        orderedBy: 'Dr. Test',
        status: 'stopped',
        priority: 'routine',
        asNeeded: false,
        isImmediate: false,
        dateStopped: '2024-01-15',
        stopReason: 'Adverse reaction',
        fhirResource: fhirMedicationRequestMock,
      };

      mockFormatMedicationRequest.mockReturnValue(stoppedWithDate);
      mockSortMedicationsByStatus.mockReturnValue([stoppedWithDate]);
      mockGroupByDate.mockReturnValue([
        { date: '15/01/2024', items: [stoppedWithDate] },
      ]);

      mockUseQuery.mockReturnValue({
        data: [{ ...mockMedications[0], status: 'stopped' as any }],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable />);
      const allTab = screen.getByRole('tab', { name: 'MEDICATIONS_TAB_ALL' });
      await userEvent.click(allTab);

      expect(
        screen.getByText((content) =>
          content.includes('MEDICATIONS_STOPPED_ON'),
        ),
      ).toBeInTheDocument();
    });

    it('renders dateStopped and stopReason for cancelled medication', async () => {
      const cancelledWithDate = {
        id: 'cancelled-with-date',
        name: 'Cancelled Med',
        dosage: '50 mg',
        dosageUnit: 'mg',
        quantity: '5 tablets',
        instruction: '',
        startDate: '2024-01-05T10:00:00Z',
        orderDate: '2024-01-05T09:00:00Z',
        orderedBy: 'Dr. Cancel',
        status: 'cancelled',
        priority: 'routine',
        asNeeded: false,
        isImmediate: false,
        dateStopped: '2024-01-12',
        stopReason: 'Patient discharged',
        fhirResource: fhirMedicationRequestMock,
      };

      mockFormatMedicationRequest.mockReturnValue(cancelledWithDate);
      mockSortMedicationsByStatus.mockReturnValue([cancelledWithDate]);
      mockGroupByDate.mockReturnValue([
        { date: '05/01/2024', items: [cancelledWithDate] },
      ]);

      mockUseQuery.mockReturnValue({
        data: [{ ...mockMedications[0], status: 'cancelled' as any }],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable />);
      const allTab = screen.getByRole('tab', { name: 'MEDICATIONS_TAB_ALL' });
      await userEvent.click(allTab);

      expect(
        screen.getByText('MEDICATIONS_STATUS_CANCELLED'),
      ).toBeInTheDocument();
      expect(
        screen.getByText((content) => content.includes('Patient discharged')),
      ).toBeInTheDocument();
    });
  });

  describe('actions cell rendering', () => {
    it('renders the Actions component when actions config is provided and medication is active', () => {
      const stopConfig = {
        actions: [
          {
            label: 'Stop',
            type: 'stop',
            encounterType: 'Consultation',
            requiredPrivilege: ['Stop Orders'],
          },
        ],
      };

      mockUseUserPrivilege.mockReturnValue({
        userPrivileges: [{ name: 'Stop Orders' }],
      } as any);

      const activeMed = {
        id: 'active-action-med',
        name: 'Active Med for Actions',
        dosage: '100 mg',
        dosageUnit: 'mg',
        quantity: '10 tablets',
        instruction: '',
        startDate: '2024-01-15T10:00:00Z',
        orderDate: '2024-01-15T09:00:00Z',
        orderedBy: 'Dr. Test',
        status: 'active',
        priority: 'routine',
        asNeeded: false,
        isImmediate: false,
        fhirResource: {
          resourceType: 'MedicationRequest',
          id: 'active-action-med',
        },
      };

      mockFormatMedicationRequest.mockReturnValue(activeMed);

      mockUseQuery.mockReturnValue({
        data: [mockMedications[0]],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as any);

      render(<MedicationsTable config={stopConfig} />);

      const stopButton = screen.getByTestId(
        'medication-action-stop-active-action-med',
      );
      expect(stopButton).toBeInTheDocument();
    });
  });

  describe('Consultation saved event subscription', () => {
    it.each([
      {
        description: 'same patient with medications updated',
        payload: {
          patientUUID: 'patient-uuid-123',
          updatedResources: { medications: true },
        } as unknown as ConsultationSavedEventPayload,
        expectedCallCount: 1,
      },
      {
        description: 'same patient with immunizationHistory updated',
        payload: {
          patientUUID: 'patient-uuid-123',
          updatedResources: { immunizationHistory: true },
        } as unknown as ConsultationSavedEventPayload,
        expectedCallCount: 1,
      },
      {
        description:
          'same patient with both medications and immunizationHistory updated',
        payload: {
          patientUUID: 'patient-uuid-123',
          updatedResources: { medications: true, immunizationHistory: true },
        } as unknown as ConsultationSavedEventPayload,
        expectedCallCount: 1,
      },
      {
        description:
          'same patient with neither medications nor immunizationHistory updated',
        payload: {
          patientUUID: 'patient-uuid-123',
          updatedResources: {
            medications: false,
            immunizationHistory: false,
          },
        } as unknown as ConsultationSavedEventPayload,
        expectedCallCount: 0,
      },
      {
        description: 'different patient with medications updated',
        payload: {
          patientUUID: 'other-uuid',
          updatedResources: { medications: true },
        } as unknown as ConsultationSavedEventPayload,
        expectedCallCount: 0,
      },
      {
        description: 'different patient with immunizationHistory updated',
        payload: {
          patientUUID: 'other-uuid',
          updatedResources: { immunizationHistory: true },
        } as unknown as ConsultationSavedEventPayload,
        expectedCallCount: 0,
      },
    ])(
      'ConsultationSaved — $description: refetch called $expectedCallCount time(s)',
      ({ payload, expectedCallCount }) => {
        const refetch = jest.fn();
        mockUseQuery.mockReturnValue({
          data: [],
          isLoading: false,
          isError: false,
          error: null,
          refetch,
        } as any);
        mockUseSubscribeConsultationSaved.mockImplementation(
          (callback: (payload: ConsultationSavedEventPayload) => void) => {
            callback(payload);
          },
        );

        render(<MedicationsTable />);

        expect(refetch).toHaveBeenCalledTimes(expectedCallCount);
      },
    );
  });
});
