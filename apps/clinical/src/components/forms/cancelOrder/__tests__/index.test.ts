import { dispatchAuditEvent } from '@bahmni/services';
import { createCancelOrderEntry } from '../../../../services/cancelOrderService';
import { createStopMedicationEntry } from '../../../../services/stopMedicationService';
import { useCancelOrderStore } from '../../../../stores/cancelOrderStore';
import { getRegisteredInputControls } from '../../registry';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  dispatchAuditEvent: jest.fn(),
}));

jest.mock('../../../../services/stopMedicationService', () => ({
  createStopMedicationEntry: jest.fn(),
}));

jest.mock('../CancelOrder', () => () => null);

const mockDispatchAuditEvent = dispatchAuditEvent as jest.MockedFunction<
  typeof dispatchAuditEvent
>;

describe('stopMedications input control', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useCancelOrderStore.getState().reset();
  });

  beforeAll(async () => {
    await import('../index');
  });

  function getStopMedicationsControl() {
    const controls = getRegisteredInputControls();
    return controls.find((c) => c.key === 'stopMedications');
  }

  it('should register with key "stopMedications"', () => {
    const control = getStopMedicationsControl();
    expect(control).toBeDefined();
    expect(control!.key).toBe('stopMedications');
  });

  it('reset() calls store reset', () => {
    getStopMedicationsControl()!.reset();
    const state = useCancelOrderStore.getState();
    expect(state.orderToCancel).toBeNull();
    expect(state.stopReason).toBeNull();
    expect(state.note).toBe('');
  });

  it('validate() returns true when no medication set', () => {
    expect(getStopMedicationsControl()!.validate()).toBe(true);
  });

  it('validate() returns false when mandatory fields are missing', () => {
    useCancelOrderStore.getState().setOrderToCancel({
      resourceType: 'MedicationRequest',
      id: 'med-1',
      status: 'active',
      intent: 'order',
      subject: { reference: 'Patient/p-1' },
    });
    expect(getStopMedicationsControl()!.validate()).toBe(false);
  });

  it('validate() sets the date key and the generic reason key', () => {
    const store = useCancelOrderStore.getState();
    store.setOrderToCancel({
      resourceType: 'MedicationRequest',
      id: 'med-1',
      status: 'active',
      intent: 'order',
      subject: { reference: 'Patient/p-1' },
    });
    store.setStopDate(null as unknown as Date);

    getStopMedicationsControl()!.validate();

    const { errors } = useCancelOrderStore.getState();
    expect(errors.stopDate).toBe('CANCEL_ORDER_DATE_REQUIRED');
    expect(errors.stopReason).toBe('CANCEL_ORDER_REASON_REQUIRED');
  });

  it('hasData() returns true when orderToCancel is set', () => {
    useCancelOrderStore.getState().setOrderToCancel({
      resourceType: 'MedicationRequest',
      id: 'med-1',
      status: 'active',
      intent: 'order',
      subject: { reference: 'Patient/p-1' },
    });
    expect(getStopMedicationsControl()!.hasData()).toBe(true);
  });

  it('hasData() returns false when orderToCancel is null', () => {
    expect(getStopMedicationsControl()!.hasData()).toBe(false);
  });

  it('createBundleEntries is wired directly to createStopMedicationEntry', () => {
    expect(getStopMedicationsControl()!.createBundleEntries).toBe(
      createStopMedicationEntry,
    );
  });

  it('onSubmitSuccess dispatches a STOP_MEDICATION audit event for the submitted patient', () => {
    getStopMedicationsControl()!.onSubmitSuccess!({
      patientUUID: 'patient-1',
      encounterTypeName: 'Consultation',
      updatedConcepts: new Map(),
    });

    expect(mockDispatchAuditEvent).toHaveBeenCalledTimes(1);
    expect(mockDispatchAuditEvent).toHaveBeenCalledWith({
      eventType: 'STOP_MEDICATION',
      patientUuid: 'patient-1',
      messageParams: {},
    });
  });
});

describe('cancelOrder input control', () => {
  beforeAll(async () => {
    await import('../index');
  });

  const getCancelOrderControl = () =>
    getRegisteredInputControls().find((c) => c.key === 'cancelOrder');

  it('contributes its cancellation to the encounter bundle rather than submitting directly', () => {
    const control = getCancelOrderControl();

    expect(control!.createBundleEntries).toBe(createCancelOrderEntry);
    expect(control!.prepareBundleEntries).toBeUndefined();
    expect(control!.onDirectSubmit).toBeUndefined();
  });

  it('is the target for a ServiceRequest delete action', () => {
    const control = getCancelOrderControl();

    expect(control!.handledResourceTypes).toEqual(['ServiceRequest']);
    expect(control!.handledActionTypes).toEqual(['delete']);
  });

  describe('onSubmitError', () => {
    const cancelOrderControl = () =>
      getRegisteredInputControls().find((c) => c.key === 'cancelOrder')!;

    it('notifies, resets the store and closes the pad on an order state error', () => {
      const closePad = jest.fn();
      const showError = jest.fn();
      useCancelOrderStore.getState().setOrderToCancel({
        resourceType: 'ServiceRequest',
        id: 'sr-1',
        status: 'active',
        intent: 'order',
        subject: { reference: 'Patient/p-1' },
      });

      const handled = cancelOrderControl().onSubmitError!(
        new Error('Invalid input', {
          cause: { response: { data: 'CANCEL_REPORT_SUBMITTED' } },
        }),
        { closePad, showError },
      );

      expect(handled).toBe(true);
      expect(showError).toHaveBeenCalledWith('ERROR_ORDER_COMPLETED');
      expect(useCancelOrderStore.getState().orderToCancel).toBeNull();
      expect(closePad).toHaveBeenCalled();
    });

    it('ignores other errors', () => {
      const closePad = jest.fn();
      const showError = jest.fn();

      const handled = cancelOrderControl().onSubmitError!(
        new Error('Server error'),
        { closePad, showError },
      );

      expect(handled).toBe(false);
      expect(showError).not.toHaveBeenCalled();
      expect(closePad).not.toHaveBeenCalled();
    });
  });

  it('onSubmitSuccess dispatches a CANCEL_ORDER audit event naming the cancelled order', () => {
    jest.clearAllMocks();
    useCancelOrderStore.getState().setOrderToCancel({
      resourceType: 'ServiceRequest',
      id: 'order-1',
      status: 'active',
      intent: 'order',
      subject: { reference: 'Patient/p-1' },
      code: { text: 'Physical Examination' },
    });

    getCancelOrderControl()!.onSubmitSuccess!({
      patientUUID: 'patient-1',
      encounterTypeName: 'Consultation',
      updatedConcepts: new Map(),
    });

    expect(mockDispatchAuditEvent).toHaveBeenCalledWith({
      eventType: 'CANCEL_ORDER',
      patientUuid: 'patient-1',
      messageParams: {
        orderUuid: 'order-1',
        orderName: 'Physical Examination',
      },
    });
    useCancelOrderStore.getState().reset();
  });
});

describe('cancelVaccination input control', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useCancelOrderStore.getState().reset();
  });

  beforeAll(async () => {
    await import('../index');
  });

  function getCancelVaccinationControl() {
    const controls = getRegisteredInputControls();
    return controls.find((c) => c.key === 'cancelVaccination');
  }

  it('should register with key "cancelVaccination"', () => {
    const control = getCancelVaccinationControl();
    expect(control).toBeDefined();
    expect(control!.key).toBe('cancelVaccination');
  });

  it('reuses the CancelOrder component also used by the "stopMedications" entry', () => {
    const controls = getRegisteredInputControls();
    const stopMedicationsControl = controls.find(
      (c) => c.key === 'stopMedications',
    );
    const cancelVaccinationControl = getCancelVaccinationControl();
    expect(cancelVaccinationControl!.component).toBe(
      stopMedicationsControl!.component,
    );
  });

  it('reset() calls the shared store reset', () => {
    getCancelVaccinationControl()!.reset();
    const state = useCancelOrderStore.getState();
    expect(state.orderToCancel).toBeNull();
    expect(state.stopReason).toBeNull();
    expect(state.note).toBe('');
  });

  it('validate() returns true when no medication set', () => {
    expect(getCancelVaccinationControl()!.validate()).toBe(true);
  });

  it('validate() returns false when mandatory fields are missing', () => {
    useCancelOrderStore.getState().setOrderToCancel({
      resourceType: 'MedicationRequest',
      id: 'med-1',
      status: 'active',
      intent: 'order',
      subject: { reference: 'Patient/p-1' },
    });
    expect(getCancelVaccinationControl()!.validate()).toBe(false);
  });

  it('validate() sets the generic CANCEL_ORDER_REASON_REQUIRED key', () => {
    const store = useCancelOrderStore.getState();
    store.setOrderToCancel({
      resourceType: 'MedicationRequest',
      id: 'med-1',
      status: 'active',
      intent: 'order',
      subject: { reference: 'Patient/p-1' },
    });
    store.setInputControlKey('cancelVaccination');

    getCancelVaccinationControl()!.validate();

    const { errors } = useCancelOrderStore.getState();
    expect(errors.stopReason).toBe('CANCEL_ORDER_REASON_REQUIRED');
  });

  it('hasData() returns true when orderToCancel is set', () => {
    useCancelOrderStore.getState().setOrderToCancel({
      resourceType: 'MedicationRequest',
      id: 'med-1',
      status: 'active',
      intent: 'order',
      subject: { reference: 'Patient/p-1' },
    });
    expect(getCancelVaccinationControl()!.hasData()).toBe(true);
  });

  it('hasData() returns false when orderToCancel is null', () => {
    expect(getCancelVaccinationControl()!.hasData()).toBe(false);
  });

  it('createBundleEntries is wired directly to createStopMedicationEntry', () => {
    expect(getCancelVaccinationControl()!.createBundleEntries).toBe(
      createStopMedicationEntry,
    );
  });

  it('shares the same underlying store state as the "stopMedications" entry', () => {
    const controls = getRegisteredInputControls();
    const stopMedicationsControl = controls.find(
      (c) => c.key === 'stopMedications',
    );
    const cancelVaccinationControl = getCancelVaccinationControl();

    useCancelOrderStore.getState().setOrderToCancel({
      resourceType: 'MedicationRequest',
      id: 'shared-med-1',
      status: 'active',
      intent: 'order',
      subject: { reference: 'Patient/p-1' },
    });

    // Both entries read/write the same Zustand store, so hasData() agrees.
    expect(cancelVaccinationControl!.hasData()).toBe(true);
    expect(stopMedicationsControl!.hasData()).toBe(true);
  });

  it('onSubmitSuccess dispatches a STOP_MEDICATION audit event for the submitted patient', () => {
    getCancelVaccinationControl()!.onSubmitSuccess!({
      patientUUID: 'patient-2',
      encounterTypeName: 'Consultation',
      updatedConcepts: new Map(),
    });

    expect(mockDispatchAuditEvent).toHaveBeenCalledTimes(1);
    expect(mockDispatchAuditEvent).toHaveBeenCalledWith({
      eventType: 'STOP_MEDICATION',
      patientUuid: 'patient-2',
      messageParams: {},
    });
  });
});
