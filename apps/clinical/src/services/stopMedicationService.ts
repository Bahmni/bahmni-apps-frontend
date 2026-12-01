import {
  createBundleEntry,
  FHIR_EXT_MEDICATION_REQUEST_NOTE_CATEGORY,
  MedicationStatus,
} from '@bahmni/services';
import { CANCEL_VACCINATION_INPUT_CONTROL_KEY } from '@bahmni/widgets';
import { BundleEntry, MedicationRequest } from 'fhir/r4';
import type { EncounterContext } from '../components/forms/models';
import { useCancelOrderStore } from '../stores/cancelOrderStore';
import { createEncounterReferenceFromString } from '../utils/fhir/referenceCreator';

export const FHIR_EXT_MEDICATION_REQUEST_DATE_STOPPED =
  'http://fhir.bahmni.org/ext/medicationRequest/dateStopped'; // NOSONAR

export function createStopMedicationEntry(
  ctx: EncounterContext,
): BundleEntry[] {
  const state = useCancelOrderStore.getState();
  if (!state.orderToCancel?.id || !state.stopReason) return [];

  const patientUuid = state.orderToCancel.subject?.reference?.split('/').pop();
  if (!patientUuid) return [];

  const isCancelVaccination =
    state.inputControlKey === CANCEL_VACCINATION_INPUT_CONTROL_KEY;
  const status = isCancelVaccination
    ? MedicationStatus.Cancelled
    : MedicationStatus.Stopped;

  // A vaccination has no date to choose: it is cancelled as of now.
  const dateStopped = isCancelVaccination ? new Date() : state.stopDate;
  const stopDate = `${dateStopped.getFullYear()}-${String(dateStopped.getMonth() + 1).padStart(2, '0')}-${String(dateStopped.getDate()).padStart(2, '0')}`;

  const resource: MedicationRequest = {
    resourceType: 'MedicationRequest',
    status: status as MedicationRequest['status'],
    intent: 'order',
    subject: { reference: `Patient/${patientUuid}` },
    medicationCodeableConcept: { text: '' },
    encounter: createEncounterReferenceFromString(ctx.encounterReference),
    priorPrescription: {
      reference: `MedicationRequest/${state.orderToCancel.id}`,
    },
    statusReason: {
      coding: [
        { code: state.stopReason.uuid, display: state.stopReason.display },
      ],
      text: state.stopReason.display,
    },
    extension: [
      {
        url: FHIR_EXT_MEDICATION_REQUEST_DATE_STOPPED,
        valueDateTime: stopDate,
      },
    ],
  };

  if (state.note) {
    resource.note = [
      {
        extension: [
          {
            url: FHIR_EXT_MEDICATION_REQUEST_NOTE_CATEGORY,
            valueCode: 'cancellation-note',
          },
        ],
        text: state.note,
      },
    ];
  }

  return [
    createBundleEntry(
      `urn:uuid:stop-${state.orderToCancel.id}`,
      resource,
      'POST',
    ),
  ];
}
