import {
  AUDIT_LOG_EVENT_DETAILS,
  type AuditEventType,
  dispatchAuditEvent,
} from '@bahmni/services';
import { CANCEL_ORDER_INPUT_CONTROL_KEY } from '../../../constants/app';
import {
  createCancelOrderEntry,
  prepareCancelOrder,
} from '../../../services/cancelOrderService';
import { createStopMedicationEntry } from '../../../services/stopMedicationService';
import { useCancelOrderStore } from '../../../stores/cancelOrderStore';
import type { SubmissionResult } from '../models';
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

// Cancels an order (a ServiceRequest). The cancellation is a ServiceRequest entry in
// the encounter bundle, so it is saved with the consultation's encounter.
registerInputControl({
  key: CANCEL_ORDER_INPUT_CONTROL_KEY,
  handledActionTypes: ['delete'],
  handledResourceTypes: ['ServiceRequest'],
  component: CancelOrder,
  reset: () => useCancelOrderStore.getState().reset(),
  validate: () => useCancelOrderStore.getState().validate(),
  hasData: () => useCancelOrderStore.getState().hasData(),
  subscribe: (cb) => useCancelOrderStore.subscribe(cb),
  prepareBundleEntries: prepareCancelOrder,
  createBundleEntries: createCancelOrderEntry,
});
