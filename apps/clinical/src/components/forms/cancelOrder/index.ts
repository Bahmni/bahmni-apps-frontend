import {
  AUDIT_LOG_EVENT_DETAILS,
  type AuditEventType,
  dispatchAuditEvent,
  isOrderStateError,
} from '@bahmni/services';
import { CANCEL_ORDER_INPUT_CONTROL_KEY } from '../../../constants/app';
import { createCancelOrderEntry } from '../../../services/cancelOrderService';
import { createStopMedicationEntry } from '../../../services/stopMedicationService';
import { useCancelOrderStore } from '../../../stores/cancelOrderStore';
import type { InputControl, SubmissionResult } from '../models';
import { registerInputControl } from '../registry';
import CancelOrder from './CancelOrder';

const dispatchStopMedicationAuditEvent = (result: SubmissionResult) => {
  dispatchAuditEvent({
    eventType: AUDIT_LOG_EVENT_DETAILS.STOP_MEDICATION
      .eventType as AuditEventType,
    patientUuid: result.patientUUID,
    messageParams: {},
  });
};

const dispatchCancelOrderAuditEvent = (result: SubmissionResult) => {
  const { orderToCancel } = useCancelOrderStore.getState();
  dispatchAuditEvent({
    eventType: AUDIT_LOG_EVENT_DETAILS.CANCEL_ORDER.eventType as AuditEventType,
    patientUuid: result.patientUUID,
    messageParams: {
      orderUuid: orderToCancel?.id,
      orderName:
        orderToCancel?.resourceType === 'ServiceRequest'
          ? orderToCancel.code?.text
          : undefined,
    },
  });
};

const handleCancelOrderError: NonNullable<InputControl['onSubmitError']> = (
  error,
  { closePad },
) => {
  if (!isOrderStateError(error.message)) return;
  useCancelOrderStore.getState().reset();
  closePad();
};

registerInputControl({
  key: 'stopMedications',
  handledActionTypes: ['delete'],
  handledResourceTypes: ['MedicationRequest'],
  component: CancelOrder,
  reset: () => useCancelOrderStore.getState().reset(),
  validate: () => useCancelOrderStore.getState().validate(),
  hasData: () => useCancelOrderStore.getState().hasData(),
  subscribe: (cb) => useCancelOrderStore.subscribe(cb),
  createBundleEntries: createStopMedicationEntry,
  onSubmitSuccess: dispatchStopMedicationAuditEvent,
});

registerInputControl({
  key: 'cancelVaccination',
  handledActionTypes: ['delete'],
  handledResourceTypes: ['MedicationRequest'],
  component: CancelOrder,
  reset: () => useCancelOrderStore.getState().reset(),
  validate: () => useCancelOrderStore.getState().validate(),
  hasData: () => useCancelOrderStore.getState().hasData(),
  subscribe: (cb) => useCancelOrderStore.subscribe(cb),
  createBundleEntries: createStopMedicationEntry,
  onSubmitSuccess: dispatchStopMedicationAuditEvent,
});

registerInputControl({
  key: CANCEL_ORDER_INPUT_CONTROL_KEY,
  handledActionTypes: ['delete'],
  handledResourceTypes: ['ServiceRequest'],
  component: CancelOrder,
  reset: () => useCancelOrderStore.getState().reset(),
  validate: () => useCancelOrderStore.getState().validate(),
  hasData: () => useCancelOrderStore.getState().hasData(),
  subscribe: (cb) => useCancelOrderStore.subscribe(cb),
  createBundleEntries: createCancelOrderEntry,
  onSubmitSuccess: dispatchCancelOrderAuditEvent,
  onSubmitError: handleCancelOrderError,
});
