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
import { useStopMedicationStore } from '../../../stores/stopMedicationsStore';
import type { SubmissionResult } from '../models';
import { registerInputControl } from '../registry';
import StopMedicationForm from './StopMedicationForm';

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
  component: StopMedicationForm,
  reset: () => useStopMedicationStore.getState().reset(),
  validate: () => useStopMedicationStore.getState().validate(),
  hasData: () => useStopMedicationStore.getState().hasData(),
  subscribe: (cb) => useStopMedicationStore.subscribe(cb),
  createBundleEntries: createStopMedicationEntry,
  onSubmitSuccess: dispatchStopMedicationAuditEvent,
});

registerInputControl({
  key: 'cancelVaccination',
  handledActionTypes: ['delete'],
  handledResourceTypes: ['MedicationRequest'],
  component: StopMedicationForm,
  reset: () => useStopMedicationStore.getState().reset(),
  validate: () => useStopMedicationStore.getState().validate(),
  hasData: () => useStopMedicationStore.getState().hasData(),
  subscribe: (cb) => useStopMedicationStore.subscribe(cb),
  createBundleEntries: createStopMedicationEntry,
  onSubmitSuccess: dispatchStopMedicationAuditEvent,
});

// Cancels an order (a ServiceRequest). The cancellation is a ServiceRequest entry in
// the encounter bundle, so it is saved with the consultation's encounter.
registerInputControl({
  key: CANCEL_ORDER_INPUT_CONTROL_KEY,
  handledActionTypes: ['delete'],
  handledResourceTypes: ['ServiceRequest'],
  component: StopMedicationForm,
  reset: () => useStopMedicationStore.getState().reset(),
  validate: () => useStopMedicationStore.getState().validate(),
  hasData: () => useStopMedicationStore.getState().hasData(),
  subscribe: (cb) => useStopMedicationStore.subscribe(cb),
  prepareBundleEntries: prepareCancelOrder,
  createBundleEntries: createCancelOrderEntry,
});
