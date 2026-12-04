import {
  get,
  getActiveLinkedServiceRequests,
  getTasks,
} from '@bahmni/services';
import type { Bundle, ServiceRequest, ValueSet } from 'fhir/r4';
import type { EncounterContext } from '../../components/forms/models';
import { useCancelOrderStore } from '../../stores/cancelOrderStore';
import {
  CANCEL_ORDER_ERROR_KEYS,
  createCancelOrderEntry,
  fetchStopReasons,
  getCancelOrderWarnings,
  toCancelOrderError,
} from '../cancelOrderService';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  get: jest.fn(),
  getActiveLinkedServiceRequests: jest.fn(),
  getTasks: jest.fn(),
}));

const mockGet = get as jest.MockedFunction<typeof get>;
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
    'warns that work has begun when a task is %s',
    async (status) => {
      mockGetTasks.mockResolvedValue(
        taskBundle({ name: 'Imaging Task', status }),
      );

      const warnings = await getCancelOrderWarnings('order-1');

      expect(warnings.hasTaskInitiated).toBe(true);
      expect(warnings.hasLinkedOrders).toBe(false);
    },
  );

  it.each(['requested', 'ready', 'draft', 'cancelled'])(
    'does not warn when a task is only %s',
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
  // The order as the orders table already holds it, which it puts in the store.
  const order: ServiceRequest = {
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
    useCancelOrderStore.getState().reset();
  });

  it('adds nothing without a reason', () => {
    const store = useCancelOrderStore.getState();
    store.setOrderToCancel(order);

    expect(createCancelOrderEntry(ctx)).toEqual([]);
  });

  it('adds nothing without an order', () => {
    useCancelOrderStore
      .getState()
      .setStopReason({ uuid: 'r-1', display: 'Duplicate order' });

    expect(createCancelOrderEntry(ctx)).toEqual([]);
  });

  it('adds nothing when the order to stop is not a ServiceRequest', () => {
    const store = useCancelOrderStore.getState();
    store.setOrderToCancel({
      resourceType: 'MedicationRequest',
      id: 'm-1',
      status: 'active',
      intent: 'order',
      subject: { reference: 'Patient/p-1' },
    });
    store.setStopReason({ uuid: 'r-1', display: 'Duplicate order' });

    expect(createCancelOrderEntry(ctx)).toEqual([]);
  });

  it('builds a POST ServiceRequest that replaces the order, with the reason and note', () => {
    const store = useCancelOrderStore.getState();
    store.setOrderToCancel(order);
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
    const store = useCancelOrderStore.getState();
    store.setOrderToCancel(order);
    store.setStopReason({ uuid: 'r-1', display: 'Duplicate order' });
    store.setNote('   ');

    const [entry] = createCancelOrderEntry(ctx);

    expect(entry.resource).not.toHaveProperty('note');
  });

  it('points at an existing encounter when the consultation continues one', () => {
    const store = useCancelOrderStore.getState();
    store.setOrderToCancel(order);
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

describe('fetchStopReasons', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return stop reasons from ValueSet expand', async () => {
    const searchBundle: Bundle = {
      resourceType: 'Bundle',
      type: 'searchset',
      entry: [
        {
          resource: {
            resourceType: 'ValueSet',
            id: 'vs-uuid-1',
            status: 'active',
          } as ValueSet,
        },
      ],
    };
    const expandedValueSet: ValueSet = {
      resourceType: 'ValueSet',
      id: 'vs-uuid-1',
      status: 'active',
      expansion: {
        timestamp: '2025-01-01',
        contains: [
          { code: 'reason-1', display: 'Adverse reaction' },
          { code: 'reason-2', display: 'Patient request' },
        ],
      },
    };
    mockGet
      .mockResolvedValueOnce(searchBundle)
      .mockResolvedValueOnce(expandedValueSet);

    const result = await fetchStopReasons('Stopped Order Reason');

    expect(result).toEqual([
      { uuid: 'reason-1', display: 'Adverse reaction' },
      { uuid: 'reason-2', display: 'Patient request' },
    ]);
    expect(mockGet).toHaveBeenCalledWith(
      '/openmrs/ws/fhir2/R4/ValueSet?title=Stopped%20Order%20Reason',
    );
  });

  it('should use custom concept set name when provided', async () => {
    mockGet.mockResolvedValueOnce({
      resourceType: 'Bundle',
      type: 'searchset',
      entry: [],
    });

    await fetchStopReasons('Custom Stop Reasons');

    expect(mockGet).toHaveBeenCalledWith(
      expect.stringContaining(encodeURIComponent('Custom Stop Reasons')),
    );
  });

  it('should skip title search and call expand directly when a UUID is provided', async () => {
    const uuid = 'd7380c43-5e07-11ef-8f7c-0242ac120002';
    const expandedValueSet: ValueSet = {
      resourceType: 'ValueSet',
      id: uuid,
      status: 'active',
      expansion: {
        timestamp: '2025-01-01',
        contains: [{ code: 'r1', display: 'Reason One' }],
      },
    };
    mockGet.mockResolvedValueOnce(expandedValueSet);

    const result = await fetchStopReasons(uuid);

    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith(
      expect.stringContaining(`/${uuid}/$expand`),
    );
    expect(result).toEqual([{ uuid: 'r1', display: 'Reason One' }]);
  });

  it('should return empty array when ValueSet not found', async () => {
    mockGet.mockResolvedValueOnce({
      resourceType: 'Bundle',
      type: 'searchset',
      entry: [],
    });
    expect(await fetchStopReasons('Stopped Order Reason')).toEqual([]);
  });

  it('should return empty array on API error', async () => {
    mockGet.mockRejectedValueOnce(new Error('Network error'));
    expect(await fetchStopReasons('Stopped Order Reason')).toEqual([]);
  });

  it('should return uuid="" and display="" for entries with null code and null display', async () => {
    const searchBundle: Bundle = {
      resourceType: 'Bundle',
      type: 'searchset',
      entry: [
        {
          resource: {
            resourceType: 'ValueSet',
            id: 'vs-uuid-null',
            status: 'active',
          } as ValueSet,
        },
      ],
    };
    const expandedValueSet: ValueSet = {
      resourceType: 'ValueSet',
      id: 'vs-uuid-null',
      status: 'active',
      expansion: {
        timestamp: '2025-01-01',
        contains: [
          { code: undefined, display: undefined },
          { code: 'reason-3', display: 'Valid Reason' },
        ],
      },
    };
    mockGet
      .mockResolvedValueOnce(searchBundle)
      .mockResolvedValueOnce(expandedValueSet);

    const result = await fetchStopReasons('Stopped Order Reason');

    expect(result).toEqual([
      { uuid: '', display: '' },
      { uuid: 'reason-3', display: 'Valid Reason' },
    ]);
  });
});
