import type { ConsultationEventPayload } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { act, render, screen, fireEvent } from '@testing-library/react';

import { useCancelOrderStore } from '../../../../stores/cancelOrderStore';
import CancelOrder from '../CancelOrder';

let capturedDropdownProps: any = null;

jest.mock('@bahmni/design-system', () => {
  const actual = jest.requireActual('@bahmni/design-system');
  return {
    ...actual,
    Dropdown: jest.fn((props: any) => {
      capturedDropdownProps = props;
      return (
        <div
          data-testid="cancel-order-reason-dropdown"
          data-invalid={props.invalid ? 'true' : undefined}
        >
          {props.invalid && props.invalidText ? (
            <span>{props.invalidText}</span>
          ) : null}
        </div>
      );
    }),
  };
});

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: jest.fn(() => ({
    t: (key: string) => key,
  })),
  get: jest.fn(),
}));

const mockAddNotification = jest.fn();
jest.mock('@bahmni/widgets', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
}));

jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual('@tanstack/react-query'),
  useQuery: jest.fn(),
}));

jest.mock('../../../../services/cancelOrderService', () => ({
  fetchStopReasons: jest.fn(),
}));

jest.mock('../utils', () => ({
  ...jest.requireActual('../utils'),
  getCancelOrderWarnings: jest.fn(),
}));

jest.mock('../../../../stores/cancelOrderStore', () => ({
  useCancelOrderStore: jest.fn(),
}));

// Prevent SCSS module resolution errors in jsdom
jest.mock('../styles/CancelOrder.module.scss', () => ({}), {
  virtual: true,
});

const NOTE_PLACEHOLDER = 'CANCEL_ORDER_NOTE_PLACEHOLDER';

const mockOrder = {
  resourceType: 'ServiceRequest' as const,
  id: 'order-1',
  status: 'active' as const,
  intent: 'order' as const,
  subject: { reference: 'Patient/patient-uuid-1' },
  code: { text: 'Chest X-Ray' },
  requester: { display: 'Dr. Smith' },
  occurrencePeriod: { start: '2026-11-27T10:00:00Z' },
};

const mockMedication = {
  resourceType: 'MedicationRequest' as const,
  id: 'med-uuid-1',
  status: 'active' as const,
  intent: 'order' as const,
  subject: { reference: 'Patient/patient-uuid-1' },
  medicationReference: { display: 'Aspirin 100 mg' },
};

const adverseReaction = { uuid: 'reason-uuid-1', display: 'Adverse reaction' };
const patientRequest = { uuid: 'reason-uuid-2', display: 'Patient request' };
const mockStopReasons = [adverseReaction, patientRequest];

const defaultFieldConfig = {
  stopDate: { isVisible: true, isMandatory: true },
  stopReason: { isVisible: true, isMandatory: true },
  note: { isVisible: true, isMandatory: false },
};

const mockUseQuery = jest.mocked(useQuery);
const mockUseCancelOrderStore = jest.mocked(useCancelOrderStore);

const makeStoreMock = (overrides: Record<string, unknown> = {}) => ({
  stopDate: new Date('2025-06-10'),
  stopReason: null as { uuid: string; display: string } | null,
  note: '',
  errors: {} as Record<string, string>,
  fieldConfig: defaultFieldConfig,
  setStopDate: jest.fn(),
  setStopReason: jest.fn(),
  setNote: jest.fn(),
  setOrderToCancel: jest.fn(),
  setFieldConfig: jest.fn(),
  setInputControlKey: jest.fn(),
  ...overrides,
});

const mockQueries = (
  results: {
    stopReasons?: unknown;
    medicationConfig?: unknown;
    warnings?: unknown;
  } = {},
) => {
  const { stopReasons = mockStopReasons, medicationConfig, warnings } = results;
  mockUseQuery.mockImplementation((({ queryKey }: any) => {
    const dataByKey: Record<string, unknown> = {
      stopReasons,
      medicationConfig,
      cancelOrderWarnings: warnings,
    };
    return { data: dataByKey[queryKey[0]], isLoading: false, error: null };
  }) as any);
};

interface SetupOptions {
  store?: Record<string, unknown>;
  inputControlConfig?: object;
  startContext?: object;
}

const mountForm = async (
  resource: object,
  { store = {}, inputControlConfig, startContext }: SetupOptions = {},
) => {
  const storeMock = makeStoreMock(store);
  mockUseCancelOrderStore.mockReturnValue(storeMock as any);
  const element = (res: object = resource) => (
    <CancelOrder
      encounterSessionStartContext={
        {
          context: startContext,
          action: { type: 'delete', resources: [res] },
        } as ConsultationEventPayload
      }
      inputControlConfig={inputControlConfig as any}
    />
  );
  let utils!: ReturnType<typeof render>;
  await act(async () => {
    utils = render(element());
  });
  return { storeMock, element, ...utils };
};

const mountOrderForm = (options: SetupOptions = {}) =>
  mountForm(mockOrder, {
    ...options,
    inputControlConfig: { type: 'cancelOrder', ...options.inputControlConfig },
  });

const mountMedicationForm = (options: SetupOptions = {}) =>
  mountForm(mockMedication, options);

describe('CancelOrder', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedDropdownProps = null;
    mockQueries();
    mockUseCancelOrderStore.mockReturnValue(makeStoreMock() as any);
  });

  it('renders nothing, and registers no order, without a delete action', () => {
    const storeMock = makeStoreMock();
    mockUseCancelOrderStore.mockReturnValue(storeMock as any);

    const { container, rerender } = render(<CancelOrder />);
    expect(container).toBeEmptyDOMElement();

    rerender(<CancelOrder encounterSessionStartContext={{}} />);
    expect(container).toBeEmptyDOMElement();
    expect(storeMock.setOrderToCancel).not.toHaveBeenCalled();
  });

  describe('cancel order form', () => {
    it('shows the order with its reason and note fields, and registers it with the store', async () => {
      const { storeMock } = await mountOrderForm();

      expect(screen.getByTestId('cancel-order-form-tile')).toBeInTheDocument();
      expect(screen.getByText('Chest X-Ray')).toBeInTheDocument();
      expect(screen.getByTestId('cancel-order-details')).toHaveTextContent(
        /CANCEL_ORDER_ORDERED_BY Dr\. Smith.*CANCEL_ORDER_ORDERED_ON/,
      );
      expect(capturedDropdownProps.titleText).toBe('CANCEL_ORDER_REASON_LABEL');
      expect(capturedDropdownProps.label).toBe('CANCEL_ORDER_REASON_LABEL');
      expect(screen.getByPlaceholderText(NOTE_PLACEHOLDER)).toBeInTheDocument();

      expect(
        screen.queryByTestId('cancel-order-date-input'),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId('cancel-order-add-note-link'),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId('cancel-order-warning-linked-orders'),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId('cancel-order-warning-task-initiated'),
      ).not.toBeInTheDocument();

      expect(storeMock.setOrderToCancel).toHaveBeenCalledTimes(1);
      expect(storeMock.setOrderToCancel).toHaveBeenCalledWith(mockOrder);
      expect(storeMock.setInputControlKey).toHaveBeenCalledWith('cancelOrder');
    });

    it('warns about linked orders and about work that has already begun', async () => {
      mockQueries({
        warnings: { hasLinkedOrders: true, hasTaskInitiated: true },
      });

      await mountOrderForm();

      expect(
        screen.getByTestId('cancel-order-warning-linked-orders'),
      ).toBeInTheDocument();
      expect(
        screen.getByTestId('cancel-order-warning-task-initiated'),
      ).toBeInTheDocument();
    });

    it('hides the reason and the note, with its counter, when their fields are not visible', async () => {
      await mountOrderForm({
        store: {
          note: 'some text',
          fieldConfig: {
            ...defaultFieldConfig,
            stopReason: { isVisible: false },
            note: { isVisible: false },
          },
        },
      });

      expect(
        screen.queryByTestId('cancel-order-reason-dropdown'),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByPlaceholderText(NOTE_PLACEHOLDER),
      ).not.toBeInTheDocument();
      expect(screen.queryByText(/\/100/)).not.toBeInTheDocument();
    });
  });

  describe('stop reason', () => {
    it('offers the reasons the API returns, and shows their validation error', async () => {
      await mountOrderForm({
        store: { errors: { stopReason: 'STOP_MEDICATION_REASON_REQUIRED' } },
      });

      expect(capturedDropdownProps.items).toEqual(mockStopReasons);
      expect(
        screen.getByText('STOP_MEDICATION_REASON_REQUIRED'),
      ).toBeInTheDocument();
    });

    it('sets the reason that is chosen', async () => {
      const { storeMock } = await mountOrderForm();

      capturedDropdownProps.onChange({ selectedItem: patientRequest });

      expect(storeMock.setStopReason).toHaveBeenCalledWith(patientRequest);
    });

    it('clears the reason when the selected one is chosen again, or nothing is selected', async () => {
      const { storeMock } = await mountOrderForm({
        store: { stopReason: adverseReaction },
      });

      capturedDropdownProps.onChange({ selectedItem: adverseReaction });
      capturedDropdownProps.onChange({ selectedItem: null });

      expect(storeMock.setStopReason.mock.calls).toEqual([[null], [null]]);
    });

    it('looks the reasons up by the concept set of the control config', async () => {
      await mountOrderForm({
        inputControlConfig: {
          metadata: { stoppedOrderReasonConceptSet: 'Custom Stop Reasons' },
        },
      });

      expect(mockUseQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          queryKey: ['stopReasons', 'Custom Stop Reasons'],
        }),
      );
    });

    it('does not look the reasons up, and shows an error for 5 seconds, when no concept set is configured for a service request', async () => {
      await mountOrderForm();

      expect(mockUseQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          queryKey: ['stopReasons', undefined],
          enabled: false,
        }),
      );
      expect(mockAddNotification).toHaveBeenCalledTimes(1);
      expect(mockAddNotification).toHaveBeenCalledWith({
        title: 'ERROR_DEFAULT_TITLE',
        message: 'CANCEL_ORDER_REASON_CONFIG_MISSING_ERROR',
        type: 'error',
        timeout: 5000,
      });
    });

    it('does not show the missing config error when a concept set is configured or for a medication', async () => {
      await mountOrderForm({
        inputControlConfig: {
          metadata: { stoppedOrderReasonConceptSet: 'Custom Stop Reasons' },
        },
      });
      await mountMedicationForm();

      expect(mockAddNotification).not.toHaveBeenCalled();
    });

    it('prefers the concept set of the action over the one of the control config', async () => {
      await mountOrderForm({
        startContext: { stoppedOrderReasonConceptSet: 'Action Stop Reasons' },
        inputControlConfig: {
          metadata: { stoppedOrderReasonConceptSet: 'Custom Stop Reasons' },
        },
      });

      expect(mockUseQuery).toHaveBeenCalledWith(
        expect.objectContaining({
          queryKey: ['stopReasons', 'Action Stop Reasons'],
        }),
      );
    });

    it('offers no reason of the medication config for an order', async () => {
      mockQueries({
        stopReasons: [],
        medicationConfig: { stopReasons: ['Completed'] },
      });

      await mountOrderForm();

      expect(capturedDropdownProps.items).toEqual([]);
    });
  });

  describe('note', () => {
    it('accepts a note of up to 100 characters, and ignores a longer one', async () => {
      const { storeMock } = await mountOrderForm({
        store: { note: 'existing' },
      });
      const textarea = screen.getByPlaceholderText(NOTE_PLACEHOLDER);

      fireEvent.change(textarea, { target: { value: 'B'.repeat(100) } });
      fireEvent.change(textarea, { target: { value: 'A'.repeat(101) } });

      expect(storeMock.setNote.mock.calls).toEqual([['B'.repeat(100)]]);
    });

    it('counts its characters, and can be closed, which clears it, and opened again', async () => {
      const { storeMock } = await mountOrderForm({ store: { note: 'Hello' } });
      expect(screen.getByText('5/100')).toBeInTheDocument();

      fireEvent.click(screen.getByLabelText(/close/i));

      expect(
        await screen.findByTestId('cancel-order-add-note-link'),
      ).toHaveTextContent('CANCEL_ORDER_ADD_NOTE');
      expect(
        screen.queryByPlaceholderText(NOTE_PLACEHOLDER),
      ).not.toBeInTheDocument();
      expect(storeMock.setNote).toHaveBeenCalledWith('');

      fireEvent.click(screen.getByTestId('cancel-order-add-note-link'));

      expect(
        await screen.findByPlaceholderText(NOTE_PLACEHOLDER),
      ).toBeInTheDocument();
    });

    it('stays open, without an Add Note link, when it is mandatory', async () => {
      await mountOrderForm({
        store: {
          fieldConfig: {
            ...defaultFieldConfig,
            note: { isVisible: true, isMandatory: true },
          },
        },
      });

      expect(screen.getByPlaceholderText(NOTE_PLACEHOLDER)).toBeInTheDocument();
      expect(
        screen.queryByTestId('cancel-order-add-note-link'),
      ).not.toBeInTheDocument();
    });
  });

  describe('medication', () => {
    it('shows the medication with a stop date, and registers it with the store', async () => {
      const { storeMock } = await mountMedicationForm();

      expect(screen.getByText('Aspirin 100 mg')).toBeInTheDocument();
      const dateInput = screen.getByTestId('cancel-order-date-input');
      expect(dateInput).toBeEnabled();
      expect(dateInput).toHaveAttribute('placeholder', 'dd/mm/yyyy');
      expect(screen.getByText('CANCEL_ORDER_DATE_LABEL')).toBeInTheDocument();

      expect(storeMock.setOrderToCancel).toHaveBeenCalledWith(mockMedication);
      expect(storeMock.setInputControlKey).toHaveBeenCalledWith(
        'stopMedications',
      );
      expect(storeMock.setStopDate).not.toHaveBeenCalled();
    });

    it('renders a medication without a name, and follows a change of medication', async () => {
      const { rerender, element } = await mountForm({
        ...mockMedication,
        medicationReference: {},
      });
      expect(screen.getByTestId('cancel-order-form-tile')).toBeInTheDocument();

      await act(async () => {
        rerender(
          element({
            ...mockMedication,
            id: 'med-uuid-2',
            medicationReference: { display: 'Metformin 500 mg' },
          }),
        );
      });

      expect(screen.getByText('Metformin 500 mg')).toBeInTheDocument();
    });

    it('shows the validation error of the stop date', async () => {
      await mountMedicationForm({
        store: { errors: { stopDate: 'CANCEL_ORDER_DATE_REQUIRED' } },
      });

      expect(
        screen.getByText('CANCEL_ORDER_DATE_REQUIRED'),
      ).toBeInTheDocument();
    });

    it('hides the stop date when its field is not visible', async () => {
      await mountMedicationForm({
        store: {
          fieldConfig: {
            ...defaultFieldConfig,
            stopDate: { isVisible: false },
          },
        },
      });

      expect(
        screen.queryByTestId('cancel-order-date-input'),
      ).not.toBeInTheDocument();
    });

    it('takes the field config of the medication config, when it has one', async () => {
      const stopMedicationFields = {
        stopDate: { isVisible: true, isMandatory: true },
        stopReason: { isVisible: true, isMandatory: false },
        note: { isVisible: false, isMandatory: false },
      };
      mockQueries({ medicationConfig: { stopMedicationFields } });
      const withFields = await mountMedicationForm();

      mockQueries({ medicationConfig: { stopReasons: ['Some reason'] } });
      const withoutFields = await mountMedicationForm();

      expect(withFields.storeMock.setFieldConfig).toHaveBeenCalledWith(
        stopMedicationFields,
      );
      expect(withoutFields.storeMock.setFieldConfig).not.toHaveBeenCalled();
    });

    it('falls back to the reasons of the medication config when the API returns none', async () => {
      mockQueries({
        stopReasons: [],
        medicationConfig: { stopReasons: ['Completed', 'Side effects'] },
      });

      await mountMedicationForm();

      expect(capturedDropdownProps.items).toEqual([
        { uuid: 'Completed', display: 'Completed' },
        { uuid: 'Side effects', display: 'Side effects' },
      ]);
    });

    it('shows no stop date and no title of its own when cancelling a vaccination', async () => {
      const { storeMock } = await mountMedicationForm({
        inputControlConfig: { type: 'cancelVaccination' },
      });

      expect(storeMock.setInputControlKey).toHaveBeenCalledWith(
        'cancelVaccination',
      );
      expect(storeMock.setStopDate).not.toHaveBeenCalled();
      expect(
        screen.queryByTestId('cancel-order-date-input'),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText('CANCEL_ORDER_DATE_LABEL'),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText('CANCEL_VACCINATION_FORM_TITLE'),
      ).not.toBeInTheDocument();
    });
  });
});
