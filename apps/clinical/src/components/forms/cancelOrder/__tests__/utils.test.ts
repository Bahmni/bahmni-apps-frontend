import { getActiveLinkedServiceRequests, getTasks } from '@bahmni/services';
import type { ConsultationEventPayload } from '@bahmni/services';
import type { ServiceRequest } from 'fhir/r4';
import {
  buildServiceRequestDetails,
  getCancelOrderWarnings,
  getOrderToCancel,
  resolveStopReasons,
} from '../utils';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getActiveLinkedServiceRequests: jest.fn(),
  getTasks: jest.fn(),
}));

const mockLinkedOrders = getActiveLinkedServiceRequests as jest.Mock;
const mockGetTasks = getTasks as jest.Mock;

const taskBundle = (...statuses: string[]) => ({
  resourceType: 'Bundle',
  type: 'searchset',
  entry: statuses.map((status) => ({
    resource: { resourceType: 'Task', status },
  })),
});

describe('getCancelOrderWarnings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLinkedOrders.mockResolvedValue([]);
    mockGetTasks.mockResolvedValue(taskBundle());
  });

  it('looks up the linked orders and tasks of the order', async () => {
    await getCancelOrderWarnings('order-1');

    expect(mockLinkedOrders).toHaveBeenCalledWith('order-1');
    expect(mockGetTasks).toHaveBeenCalledWith(
      undefined,
      'ServiceRequest/order-1',
    );
  });

  it('flags linked orders only when there are some', async () => {
    await expect(getCancelOrderWarnings('order-1')).resolves.toEqual({
      hasLinkedOrders: false,
      hasTaskInitiated: false,
    });

    mockLinkedOrders.mockResolvedValue([{ id: 'retake-1' }]);

    await expect(getCancelOrderWarnings('order-1')).resolves.toEqual({
      hasLinkedOrders: true,
      hasTaskInitiated: false,
    });
  });

  it.each(['in-progress', 'on-hold', 'completed'])(
    'flags work as begun when a task is %s',
    async (status) => {
      mockGetTasks.mockResolvedValue(taskBundle('requested', status));

      expect((await getCancelOrderWarnings('order-1')).hasTaskInitiated).toBe(
        true,
      );
    },
  );

  it('does not flag work as begun for tasks that have not started or have no tasks', async () => {
    mockGetTasks.mockResolvedValue(taskBundle('requested', 'ready', 'draft'));
    expect((await getCancelOrderWarnings('order-1')).hasTaskInitiated).toBe(
      false,
    );

    mockGetTasks.mockResolvedValue({
      resourceType: 'Bundle',
      type: 'searchset',
    });
    expect((await getCancelOrderWarnings('order-1')).hasTaskInitiated).toBe(
      false,
    );
  });
});

describe('getOrderToCancel', () => {
  const contextWith = (type: string) =>
    ({
      action: {
        type,
        resources: [{ resourceType: 'ServiceRequest', id: '1' }],
      },
    }) as unknown as ConsultationEventPayload;

  it('returns the first resource of a delete action', () => {
    expect(getOrderToCancel(contextWith('delete'))).toEqual({
      resourceType: 'ServiceRequest',
      id: '1',
    });
  });

  it('returns undefined for other actions or no context', () => {
    expect(getOrderToCancel(contextWith('edit'))).toBeUndefined();
    expect(getOrderToCancel(undefined)).toBeUndefined();
  });
});

describe('resolveStopReasons', () => {
  const concept = [{ uuid: 'c1', display: 'Concept reason' }];

  it('prefers concept reasons when available', () => {
    expect(resolveStopReasons(concept, false, ['Config'])).toEqual(concept);
  });

  it('falls back to config reasons for medications without concept reasons', () => {
    expect(resolveStopReasons([], false, ['Config'])).toEqual([
      { uuid: 'Config', display: 'Config' },
    ]);
    expect(resolveStopReasons(undefined, false, undefined)).toEqual([]);
  });

  it('does not fall back to config reasons for service requests', () => {
    expect(resolveStopReasons([], true, ['Config'])).toEqual([]);
  });
});

describe('buildServiceRequestDetails', () => {
  const t = ((key: string) => key) as never;

  it('is empty when requester and date are missing', () => {
    expect(
      buildServiceRequestDetails(
        { resourceType: 'ServiceRequest' } as ServiceRequest,
        t,
      ),
    ).toBe('');
  });

  it('joins the available requester and date parts with a separator', () => {
    const details = buildServiceRequestDetails(
      {
        resourceType: 'ServiceRequest',
        requester: { display: 'Dr. Who' },
        occurrencePeriod: { start: '2026-01-15T10:30:00.000Z' },
      } as ServiceRequest,
      t,
    );

    expect(details).toMatch(
      /^CANCEL_ORDER_ORDERED_BY Dr\. Who \| CANCEL_ORDER_ORDERED_ON .+/,
    );
  });
});
