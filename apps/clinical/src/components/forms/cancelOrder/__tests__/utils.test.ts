import { getActiveLinkedServiceRequests, getTasks } from '@bahmni/services';
import { getCancelOrderWarnings } from '../utils';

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
