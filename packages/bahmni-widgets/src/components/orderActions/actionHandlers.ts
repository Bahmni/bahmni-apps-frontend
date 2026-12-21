import { dispatchConsultationStart } from '@bahmni/services';
import type { ServiceRequest } from 'fhir/r4';
import { type OrderAction, OrderActionType } from './models';

export const handleOrderAction = (
  action: OrderAction,
  serviceRequest: ServiceRequest | undefined,
  categoryName: string,
): void => {
  if (action.type !== OrderActionType.Cancel || !serviceRequest) return;
  const orderToCancel: ServiceRequest = {
    ...serviceRequest,
    category: [{ text: categoryName }],
  };
  dispatchConsultationStart({
    context: {
      encounterType: action.encounterType,
      stoppedOrderReasonConceptSet: action.stoppedOrderReasonConceptSet,
    },
    action: {
      type: 'delete',
      resources: [orderToCancel],
    },
  });
};
