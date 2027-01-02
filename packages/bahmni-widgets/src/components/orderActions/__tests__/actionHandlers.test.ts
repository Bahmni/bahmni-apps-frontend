import { dispatchConsultationStart } from '@bahmni/services';
import type { ServiceRequest } from 'fhir/r4';
import { handleOrderAction } from '../actionHandlers';
import type { OrderAction } from '../models';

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

const cancelAction: OrderAction = {
  label: 'CANCEL_ACTION_LABEL',
  type: 'cancel',
  encounterType: 'Consultation',
  requiredPrivilege: ['app:clinical:cancelOrder'],
};

describe('handleOrderAction', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts a consultation with a delete action for the given order', () => {
    handleOrderAction(cancelAction, serviceRequest, 'Radiology order');

    expect(dispatchConsultationStart).toHaveBeenCalledWith({
      context: {
        encounterType: 'Consultation',
        stoppedOrderReasonConceptSet: undefined,
      },
      action: {
        type: 'delete',
        resources: [
          { ...serviceRequest, category: [{ text: 'Radiology order' }] },
        ],
      },
    });
  });

  it('passes the stop reason concept set from the action config', () => {
    handleOrderAction(
      { ...cancelAction, stoppedOrderReasonConceptSet: 'reason-set-uuid' },
      serviceRequest,
      'Radiology order',
    );

    expect(dispatchConsultationStart).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.objectContaining({
          stoppedOrderReasonConceptSet: 'reason-set-uuid',
        }),
      }),
    );
  });

  it('does nothing when there is no ServiceRequest', () => {
    handleOrderAction(cancelAction, undefined, 'Radiology order');

    expect(dispatchConsultationStart).not.toHaveBeenCalled();
  });

  it('ignores unknown action types', () => {
    handleOrderAction(
      { ...cancelAction, type: 'unknown' },
      serviceRequest,
      'Radiology order',
    );

    expect(dispatchConsultationStart).not.toHaveBeenCalled();
  });
});
