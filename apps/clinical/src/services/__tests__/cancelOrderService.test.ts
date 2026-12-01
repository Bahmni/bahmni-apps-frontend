import {
  getActiveLinkedServiceRequests,
  getServiceRequestById,
  getTasks,
} from '@bahmni/services';
import type { ServiceRequest } from 'fhir/r4';
import type { EncounterContext } from '../../components/forms/models';
import { useStopMedicationStore } from '../../stores/stopMedicationsStore';
import {
  CANCEL_ORDER_ERROR_KEYS,
  createCancelOrderEntry,
  getCancelOrderWarnings,
  prepareCancelOrder,
  toCancelOrderError,
} from '../cancelOrderService';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getActiveLinkedServiceRequests: jest.fn(),
  getServiceRequestById: jest.fn(),
  getTasks: jest.fn(),
}));

const mockGetOrder = getServiceRequestById as jest.Mock;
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

describe('createCancelOrderEntry', () => {
  // What the orders table puts in the store: display text only, no usable code.
  const tableOrder: ServiceRequest = {
    resourceType: 'ServiceRequest',
    id: 'o-1',
    status: 'active',
    intent: 'order',
    subject: { reference: 'Patient/p-1' },
    code: { text: 'X-ray of right chest' },
    requester: { display: 'Super Man' },
  };
  // The order as the server returns it, which prepareCancelOrder puts in the store.
  const fetchedOrder: ServiceRequest = {
    resourceType: 'ServiceRequest',
    id: 'o-1',
    status: 'active',
    intent: 'order',
    priority: 'routine',
    code: {
      coding: [{ code: 'concept-uuid' }],
      text: 'X-ray of right chest',
    },
    subject: { reference: 'Patient/p-1' },
    requester: { reference: 'Practitioner/original-orderer' },
  };
  const ctx: EncounterContext = {
    encounterSubject: { reference: 'Patient/p-1' },
    encounterReference: 'urn:uuid:encounter-1',
    practitionerUUID: 'logged-in-user',
    consultationDate: new Date(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    useStopMedicationStore.getState().reset();
  });

  it('adds nothing without a reason', () => {
    const store = useStopMedicationStore.getState();
    store.setMedicationToStop(tableOrder);
    store.setFullOrder(fetchedOrder);

    expect(createCancelOrderEntry(ctx)).toEqual([]);
  });

  it('adds nothing without an order', () => {
    useStopMedicationStore
      .getState()
      .setStopReason({ uuid: 'r-1', display: 'Duplicate order' });

    expect(createCancelOrderEntry(ctx)).toEqual([]);
  });

  it('adds nothing when the order to stop is not a ServiceRequest', () => {
    const store = useStopMedicationStore.getState();
    store.setMedicationToStop({
      resourceType: 'MedicationRequest',
      id: 'm-1',
      status: 'active',
      intent: 'order',
      subject: { reference: 'Patient/p-1' },
    });
    store.setStopReason({ uuid: 'r-1', display: 'Duplicate order' });

    expect(createCancelOrderEntry(ctx)).toEqual([]);
  });

  it('fails when the order was not fetched first', () => {
    const store = useStopMedicationStore.getState();
    store.setMedicationToStop(tableOrder);
    store.setStopReason({ uuid: 'r-1', display: 'Duplicate order' });

    expect(() => createCancelOrderEntry(ctx)).toThrow(
      CANCEL_ORDER_ERROR_KEYS.GENERIC,
    );
  });

  it('fails when the fetched order is a different order', () => {
    const store = useStopMedicationStore.getState();
    store.setMedicationToStop(tableOrder);
    store.setFullOrder({ ...fetchedOrder, id: 'o-2' });
    store.setStopReason({ uuid: 'r-1', display: 'Duplicate order' });

    expect(() => createCancelOrderEntry(ctx)).toThrow(
      CANCEL_ORDER_ERROR_KEYS.GENERIC,
    );
  });

  it('builds a POST ServiceRequest that replaces the order, with the reason and note', () => {
    const store = useStopMedicationStore.getState();
    store.setMedicationToStop(tableOrder);
    store.setFullOrder(fetchedOrder);
    store.setStopReason({ uuid: 'r-1', display: 'Duplicate order' });
    store.setNote(' ordered twice ');

    const [entry, ...rest] = createCancelOrderEntry(ctx);

    expect(rest).toEqual([]);
    expect(entry.request).toEqual({ method: 'POST', url: 'ServiceRequest' });
    expect(entry.fullUrl).toBe('urn:uuid:cancel-o-1');
    expect(entry.resource).toEqual({
      resourceType: 'ServiceRequest',
      status: 'active',
      intent: 'order',
      priority: 'routine',
      code: {
        coding: [{ code: 'concept-uuid' }],
        text: 'X-ray of right chest',
      },
      subject: { reference: 'Patient/p-1' },
      requester: {
        reference: 'Practitioner/logged-in-user',
        type: 'Practitioner',
      },
      encounter: { reference: 'urn:uuid:encounter-1' },
      replaces: [{ reference: 'ServiceRequest/o-1', type: 'ServiceRequest' }],
      reasonCode: [
        {
          coding: [{ code: 'r-1', display: 'Duplicate order' }],
          text: 'Duplicate order',
        },
      ],
      note: [{ text: 'ordered twice' }],
    });
  });

  it('leaves the note out when it is blank', () => {
    const store = useStopMedicationStore.getState();
    store.setMedicationToStop(tableOrder);
    store.setFullOrder(fetchedOrder);
    store.setStopReason({ uuid: 'r-1', display: 'Duplicate order' });
    store.setNote('   ');

    const [entry] = createCancelOrderEntry(ctx);

    expect(entry.resource).not.toHaveProperty('note');
  });

  it('points at an existing encounter when the consultation continues one', () => {
    const store = useStopMedicationStore.getState();
    store.setMedicationToStop(tableOrder);
    store.setFullOrder(fetchedOrder);
    store.setStopReason({ uuid: 'r-1', display: 'Duplicate order' });

    const [entry] = createCancelOrderEntry({
      ...ctx,
      encounterReference: 'Encounter/e-9',
    });

    expect((entry.resource as ServiceRequest).encounter).toEqual({
      reference: 'Encounter/e-9',
    });
  });
});

describe('prepareCancelOrder', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useStopMedicationStore.getState().reset();
  });

  // What the orders table puts in the store: display text only, no usable code.
  const order: ServiceRequest = {
    resourceType: 'ServiceRequest',
    id: 'o-1',
    status: 'active',
    intent: 'order',
    subject: { reference: 'Patient/p-1' },
    code: { text: 'X-ray of right chest' },
    requester: { display: 'Super Man' },
    category: [{ text: 'Radiology' }],
  };
  const fetched: ServiceRequest = {
    resourceType: 'ServiceRequest',
    id: 'o-1',
    status: 'active',
    intent: 'order',
    code: { coding: [{ code: 'concept-uuid' }], text: 'X-ray of right chest' },
    subject: { reference: 'Patient/p-1' },
    requester: { reference: 'Practitioner/pr-1' },
  };

  it('fetches the order into fullOrder', async () => {
    useStopMedicationStore.getState().setMedicationToStop(order);
    mockGetOrder.mockResolvedValue(fetched);

    await prepareCancelOrder();

    expect(mockGetOrder).toHaveBeenCalledWith('o-1');
    expect(useStopMedicationStore.getState().fullOrder).toEqual(fetched);
  });

  it('leaves the order from the table, and its category, untouched', async () => {
    useStopMedicationStore.getState().setMedicationToStop(order);
    mockGetOrder.mockResolvedValue(fetched);

    await prepareCancelOrder();

    expect(useStopMedicationStore.getState().medicationToStop).toBe(order);
  });

  it('clears an order fetched earlier before fetching again', async () => {
    const store = useStopMedicationStore.getState();
    store.setMedicationToStop(order);
    store.setFullOrder({ ...fetched, id: 'old-order' });
    mockGetOrder.mockRejectedValue(new Error('boom'));

    await expect(prepareCancelOrder()).rejects.toThrow();

    expect(useStopMedicationStore.getState().fullOrder).toBeNull();
  });

  it('does not fetch when there is no order to cancel', async () => {
    await prepareCancelOrder();

    expect(mockGetOrder).not.toHaveBeenCalled();
  });

  it('does not fetch a medication order', async () => {
    useStopMedicationStore.getState().setMedicationToStop({
      resourceType: 'MedicationRequest',
      id: 'm-1',
      status: 'active',
      intent: 'order',
      subject: { reference: 'Patient/p-1' },
    });

    await prepareCancelOrder();

    expect(mockGetOrder).not.toHaveBeenCalled();
  });

  it('turns a failed fetch into a translated error', async () => {
    useStopMedicationStore.getState().setMedicationToStop({
      resourceType: 'ServiceRequest',
      id: 'o-1',
      status: 'active',
      intent: 'order',
      subject: { reference: 'Patient/p-1' },
    });
    mockGetOrder.mockRejectedValue(new Error('boom'));

    await expect(prepareCancelOrder()).rejects.toThrow(
      CANCEL_ORDER_ERROR_KEYS.GENERIC,
    );
  });
});
