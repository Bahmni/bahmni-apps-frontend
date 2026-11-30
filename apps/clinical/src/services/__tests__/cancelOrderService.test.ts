import { cancelServiceRequest } from '@bahmni/services';
import type { ServiceRequest } from 'fhir/r4';
import { useStopMedicationStore } from '../../stores/stopMedicationsStore';
import {
  CANCEL_ORDER_ERROR_KEYS,
  submitCancelOrder,
  toCancelOrderError,
} from '../cancelOrderService';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  cancelServiceRequest: jest.fn(),
}));

const mockCancel = cancelServiceRequest as jest.Mock;

describe('toCancelOrderError', () => {
  it.each(['CANCEL_ALL_TASKS_COMPLETED', 'CANCEL_REPORT_SUBMITTED'])(
    'maps %s in the response body to the completed message',
    (code) => {
      const error = {
        message: 'Request failed',
        response: { data: `${code}: x` },
      };

      expect(toCancelOrderError(error).message).toBe(
        CANCEL_ORDER_ERROR_KEYS.ALREADY_COMPLETED,
      );
    },
  );

  it('reads the response from the wrapped cause the api client attaches', () => {
    const error = new Error('Unprocessable', {
      cause: { response: { data: { issue: 'CANCEL_REPORT_SUBMITTED: x' } } },
    });

    expect(toCancelOrderError(error).message).toBe(
      CANCEL_ORDER_ERROR_KEYS.ALREADY_COMPLETED,
    );
  });

  it('maps ORDER_CANCELLED to the already cancelled message', () => {
    expect(toCancelOrderError(new Error('ORDER_CANCELLED: gone')).message).toBe(
      CANCEL_ORDER_ERROR_KEYS.ALREADY_CANCELLED,
    );
  });

  it.each([new Error('boom'), 'string failure', undefined])(
    'falls back to the generic message for %p',
    (error) => {
      expect(toCancelOrderError(error).message).toBe(
        CANCEL_ORDER_ERROR_KEYS.GENERIC,
      );
    },
  );

  it('keeps the original error as the cause', () => {
    const original = new Error('boom');

    expect(toCancelOrderError(original).cause).toBe(original);
  });
});

describe('submitCancelOrder', () => {
  const serviceRequest: ServiceRequest = {
    resourceType: 'ServiceRequest',
    id: 'o-1',
    status: 'active',
    intent: 'order',
    subject: { reference: 'Patient/p-1' },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    useStopMedicationStore.getState().reset();
  });

  it('does nothing without a reason', async () => {
    useStopMedicationStore.getState().setMedicationToStop(serviceRequest);

    await submitCancelOrder();

    expect(mockCancel).not.toHaveBeenCalled();
  });

  it('does nothing without an order', async () => {
    useStopMedicationStore
      .getState()
      .setStopReason({ uuid: 'r-1', display: 'Duplicate order' });

    await submitCancelOrder();

    expect(mockCancel).not.toHaveBeenCalled();
  });

  it('cancels the order with the chosen reason and note', async () => {
    const store = useStopMedicationStore.getState();
    store.setMedicationToStop(serviceRequest);
    store.setStopReason({ uuid: 'r-1', display: 'Duplicate order' });
    store.setNote('ordered twice');
    mockCancel.mockResolvedValue({});

    await submitCancelOrder();

    expect(mockCancel).toHaveBeenCalledWith(
      'o-1',
      'r-1',
      'Duplicate order',
      'ordered twice',
    );
  });

  it('turns a failure into a translated error', async () => {
    const store = useStopMedicationStore.getState();
    store.setMedicationToStop(serviceRequest);
    store.setStopReason({ uuid: 'r-1', display: 'Duplicate order' });
    mockCancel.mockRejectedValue({
      message: 'x',
      response: { data: 'CANCEL_ALL_TASKS_COMPLETED' },
    });

    await expect(submitCancelOrder()).rejects.toThrow(
      CANCEL_ORDER_ERROR_KEYS.ALREADY_COMPLETED,
    );
  });
});
