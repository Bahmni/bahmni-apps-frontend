import { dispatchConsultationStart } from '@bahmni/services';
import type { ServiceRequest } from 'fhir/r4';
import type {
  RadiologyInvestigationViewModel,
  RadiologyOrderAction,
} from '../../models';
import { handleRadiologyAction } from '../actionHandlers';

jest.mock('@bahmni/services', () => ({
  dispatchConsultationStart: jest.fn(),
}));

const serviceRequest: ServiceRequest = {
  resourceType: 'ServiceRequest',
  id: 'order-1',
  status: 'active',
  intent: 'order',
  priority: 'routine',
  code: { coding: [{ code: 'concept-uuid' }], text: 'Chest X-Ray' },
  subject: { reference: 'Patient/patient-1' },
  category: [{ coding: [{ code: 'category-uuid' }] }],
};

const investigation = {
  id: 'order-1',
  testName: 'Chest X-Ray',
  serviceRequest,
} as RadiologyInvestigationViewModel;

const context = { patientUUID: 'patient-1', categoryName: 'Radiology order' };

const cancelAction: RadiologyOrderAction = {
  label: 'CANCEL_ACTION_LABEL',
  type: 'cancel',
  encounterType: 'Radiology Cancel',
  requiredPrivilege: ['app:clinical:cancelOrder'],
};

describe('handleRadiologyAction', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts a consultation with a delete action for the order the table already holds', () => {
    handleRadiologyAction(cancelAction, investigation, context);

    expect(dispatchConsultationStart).toHaveBeenCalledWith({
      context: { encounterType: 'Radiology Cancel' },
      action: {
        type: 'delete',
        resources: [
          { ...serviceRequest, category: [{ text: 'Radiology order' }] },
        ],
      },
    });
  });

  it('does nothing when the row has no ServiceRequest', () => {
    handleRadiologyAction(
      cancelAction,
      { ...investigation, serviceRequest: undefined },
      context,
    );

    expect(dispatchConsultationStart).not.toHaveBeenCalled();
  });

  it('ignores unknown action types', () => {
    handleRadiologyAction(
      { ...cancelAction, type: 'unknown' },
      investigation,
      context,
    );

    expect(dispatchConsultationStart).not.toHaveBeenCalled();
  });
});
