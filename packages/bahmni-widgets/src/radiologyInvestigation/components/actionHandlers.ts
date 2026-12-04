import { dispatchConsultationStart } from '@bahmni/services';
import type { ServiceRequest } from 'fhir/r4';
import type {
  RadiologyInvestigationViewModel,
  RadiologyOrderAction,
} from '../models';

export interface RadiologyActionContext {
  patientUUID: string;
  categoryName: string;
}

const toServiceRequest = (
  investigation: RadiologyInvestigationViewModel,
  { patientUUID, categoryName }: RadiologyActionContext,
): ServiceRequest => ({
  resourceType: 'ServiceRequest',
  id: investigation.id,
  status: 'active',
  intent: 'order',
  subject: { reference: `Patient/${patientUUID}` },
  code: { text: investigation.testName },
  requester: { display: investigation.orderedBy },
  occurrencePeriod: { start: investigation.orderedDate },
  category: [{ text: categoryName }],
});

const handleCancelAction = (
  action: RadiologyOrderAction,
  investigation: RadiologyInvestigationViewModel,
  context: RadiologyActionContext,
): void => {
  dispatchConsultationStart({
    context: { encounterType: action.encounterType },
    action: {
      type: 'delete',
      resources: [toServiceRequest(investigation, context)],
    },
  });
};

export const handleRadiologyAction = (
  action: RadiologyOrderAction,
  investigation: RadiologyInvestigationViewModel,
  context: RadiologyActionContext,
): void => {
  if (action.type === 'cancel') {
    handleCancelAction(action, investigation, context);
  }
};
