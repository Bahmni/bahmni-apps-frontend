import { dispatchConsultationStart } from '@bahmni/services';
import type {
  RadiologyInvestigationViewModel,
  RadiologyOrderAction,
} from '../../models';
import { handleRadiologyAction } from '../actionHandlers';

jest.mock('@bahmni/services', () => ({
  dispatchConsultationStart: jest.fn(),
}));

const investigation = {
  id: 'order-1',
  testName: 'Chest X-Ray',
  orderedBy: 'Dr. Smith',
  orderedDate: '2026-11-27T10:00:00Z',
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

  it('starts a consultation with a delete action for cancel', () => {
    handleRadiologyAction(cancelAction, investigation, context);

    expect(dispatchConsultationStart).toHaveBeenCalledWith({
      context: { encounterType: 'Radiology Cancel' },
      action: {
        type: 'delete',
        resources: [
          expect.objectContaining({
            resourceType: 'ServiceRequest',
            id: 'order-1',
            subject: { reference: 'Patient/patient-1' },
            code: { text: 'Chest X-Ray' },
            requester: { display: 'Dr. Smith' },
            occurrencePeriod: { start: '2026-11-27T10:00:00Z' },
            category: [{ text: 'Radiology order' }],
          }),
        ],
      },
    });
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
