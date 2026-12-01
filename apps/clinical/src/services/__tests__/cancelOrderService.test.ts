import {
  cancelServiceRequest,
  getActiveLinkedServiceRequests,
  getTasks,
} from '@bahmni/services';
import type { ServiceRequest } from 'fhir/r4';
import { useStopMedicationStore } from '../../stores/stopMedicationsStore';
import {
  CANCEL_ORDER_ERROR_KEYS,
  getCancelOrderWarnings,
  submitCancelOrder,
  toCancelOrderError,
} from '../cancelOrderService';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  cancelServiceRequest: jest.fn(),
  getActiveLinkedServiceRequests: jest.fn(),
  getTasks: jest.fn(),
}));

const mockCancel = cancelServiceRequest as jest.Mock;
const mockLinkedOrders = getActiveLinkedServiceRequests as jest.Mock;
const mockGetTasks = getTasks as jest.Mock;

const taskBundle = (...tasks: { name: string; status: string }[]) => ({
  resourceType: 'Bundle',
  type: 'searchset',
  entry: tasks.map(({ name, status }) => ({
    resource: { resourceType: 'Task', code: { text: name }, status },
  })),
});

describe('getCancelOrderWarnings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLinkedOrders.mockResolvedValue([]);
    mockGetTasks.mockResolvedValue(taskBundle());
  });

  it('asks for the linked orders and the tasks of the order', async () => {
    await getCancelOrderWarnings('order-1');

    expect(mockLinkedOrders).toHaveBeenCalledWith('order-1');
    expect(mockGetTasks).toHaveBeenCalledWith(
      undefined,
      'ServiceRequest/order-1',
    );
  });

  it('warns about nothing for an order with no linked orders and no started task', async () => {
    mockGetTasks.mockResolvedValue(
      taskBundle(
        { name: 'Imaging Task', status: 'requested' },
        { name: 'Diagnostic Reporting Task', status: 'draft' },
      ),
    );

    await expect(getCancelOrderWarnings('order-1')).resolves.toEqual({
      hasLinkedOrders: false,
      hasTaskInitiated: false,
    });
  });

  it('warns about linked orders when there are some', async () => {
    mockLinkedOrders.mockResolvedValue([{ id: 'retake-1' }]);

    const warnings = await getCancelOrderWarnings('order-1');

    expect(warnings.hasLinkedOrders).toBe(true);
    expect(warnings.hasTaskInitiated).toBe(false);
  });

  it.each(['in-progress', 'on-hold', 'completed'])(
    'warns that work has begun when the rad tech task is %s',
    async (status) => {
      mockGetTasks.mockResolvedValue(
        taskBundle({ name: 'Imaging Task', status }),
      );

      const warnings = await getCancelOrderWarnings('order-1');

      expect(warnings.hasTaskInitiated).toBe(true);
      expect(warnings.hasLinkedOrders).toBe(false);
    },
  );

  it.each([
    ['the reporting task', 'Diagnostic Reporting Task'],
    ['the fulfilment task', 'Radiology Service Fulfillment Task'],
  ])(
    'does not count %s being started as rad tech work',
    async (_label, name) => {
      mockGetTasks.mockResolvedValue(
        taskBundle({ name, status: 'in-progress' }),
      );

      await expect(getCancelOrderWarnings('order-1')).resolves.toEqual({
        hasLinkedOrders: false,
        hasTaskInitiated: false,
      });
    },
  );

  it.each(['requested', 'ready', 'draft', 'cancelled'])(
    'does not warn when the rad tech task is only %s',
    async (status) => {
      mockGetTasks.mockResolvedValue(
        taskBundle({ name: 'Imaging Task', status }),
      );

      expect((await getCancelOrderWarnings('order-1')).hasTaskInitiated).toBe(
        false,
      );
    },
  );

  it('handles a task search with no entries', async () => {
    mockGetTasks.mockResolvedValue({
      resourceType: 'Bundle',
      type: 'searchset',
    });

    await expect(getCancelOrderWarnings('order-1')).resolves.toEqual({
      hasLinkedOrders: false,
      hasTaskInitiated: false,
    });
  });

  it('reports both warnings together', async () => {
    mockLinkedOrders.mockResolvedValue([{ id: 'retake-1' }]);
    mockGetTasks.mockResolvedValue(
      taskBundle({ name: 'Imaging Task', status: 'in-progress' }),
    );

    await expect(getCancelOrderWarnings('order-1')).resolves.toEqual({
      hasLinkedOrders: true,
      hasTaskInitiated: true,
    });
  });
});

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
