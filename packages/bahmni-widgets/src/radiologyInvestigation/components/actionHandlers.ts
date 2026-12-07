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
  serviceRequest: ServiceRequest,
  { categoryName }: RadiologyActionContext,
): ServiceRequest => ({
  ...serviceRequest,
  category: [{ text: categoryName }],
});

const handleCancelAction = (
  action: RadiologyOrderAction,
  investigation: RadiologyInvestigationViewModel,
  context: RadiologyActionContext,
): void => {
  if (!investigation.serviceRequest) return;
  dispatchConsultationStart({
    context: { encounterType: action.encounterType },
    action: {
      type: 'delete',
      resources: [toServiceRequest(investigation.serviceRequest, context)],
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
