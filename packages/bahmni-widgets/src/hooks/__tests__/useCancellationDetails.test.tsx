import { getCancellationRecord } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ServiceRequest } from 'fhir/r4';
import type { CancellationDetails } from '../../utils/Investigations';
import {
  OrderWithCancellationDetails,
  useCancellationDetails,
} from '../useCancellationDetails';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getCancellationRecord: jest.fn(),
}));

const mockGetCancellationRecord = getCancellationRecord as jest.MockedFunction<
  typeof getCancellationRecord
>;

const bundleDetails: CancellationDetails = {
  reason: 'Order got cancelled',
  cancelledBy: 'Sarah Johnson',
  cancelledOn: '2026-12-01T10:00:00+00:00',
};

const cancellationRecord = (
  overrides: Partial<ServiceRequest> = {},
): ServiceRequest => ({
  resourceType: 'ServiceRequest',
  id: 'cancel-record',
  status: 'completed',
  intent: 'order',
  subject: { reference: 'Patient/1' },
  reasonCode: [{ text: 'Duplicate order' }],
  requester: { display: 'Dr. Who' },
  authoredOn: '2026-11-27T12:10:48+00:00',
  ...overrides,
});

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  Wrapper.displayName = 'TestWrapper';
  return Wrapper;
};

const renderUseCancellationDetails = (orders: OrderWithCancellationDetails[]) =>
  renderHook(() => useCancellationDetails(orders), {
    wrapper: createWrapper(),
  });

describe('useCancellationDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetCancellationRecord.mockResolvedValue(undefined);
  });

  it('uses the details already read from the list and does not fetch', () => {
    const orders = [
      { id: 'order-1', status: 'revoked', cancellationDetails: bundleDetails },
    ];

    const { result } = renderUseCancellationDetails(orders);

    expect(result.current.get('order-1')).toEqual(bundleDetails);
    expect(mockGetCancellationRecord).not.toHaveBeenCalled();
  });

  it('fetches the cancellation record of a revoked order that has no details', async () => {
    mockGetCancellationRecord.mockResolvedValue(cancellationRecord());
    const orders = [{ id: 'order-1', status: 'revoked' }];

    const { result } = renderUseCancellationDetails(orders);

    await waitFor(() => expect(result.current.has('order-1')).toBe(true));
    expect(mockGetCancellationRecord).toHaveBeenCalledTimes(1);
    expect(mockGetCancellationRecord).toHaveBeenCalledWith('order-1');
    expect(result.current.get('order-1')).toEqual({
      reason: 'Duplicate order',
      cancelledBy: 'Dr. Who',
      cancelledOn: '2026-11-27T12:10:48+00:00',
    });
  });

  it('fetches only for revoked orders that are missing details when the list is mixed', async () => {
    mockGetCancellationRecord.mockResolvedValue(cancellationRecord());
    const orders = [
      {
        id: 'from-list',
        status: 'revoked',
        cancellationDetails: bundleDetails,
      },
      { id: 'needs-fetch', status: 'revoked' },
      { id: 'active-order', status: 'active' },
    ];

    const { result } = renderUseCancellationDetails(orders);

    await waitFor(() => expect(result.current.has('needs-fetch')).toBe(true));
    expect(mockGetCancellationRecord).toHaveBeenCalledTimes(1);
    expect(mockGetCancellationRecord).toHaveBeenCalledWith('needs-fetch');
    expect(result.current.get('from-list')).toEqual(bundleDetails);
    expect(result.current.has('active-order')).toBe(false);
  });

  it.each(['active', 'completed', 'entered-in-error'])(
    'never fetches for an order that is %s',
    async (status) => {
      const orders = [{ id: 'order-1', status }];

      const { result } = renderUseCancellationDetails(orders);

      await waitFor(() => expect(result.current.size).toBe(0));
      expect(mockGetCancellationRecord).not.toHaveBeenCalled();
    },
  );

  it('fetches once for an order id that appears more than once', async () => {
    mockGetCancellationRecord.mockResolvedValue(cancellationRecord());
    const orders = [
      { id: 'order-1', status: 'revoked' },
      { id: 'order-1', status: 'revoked' },
    ];

    const { result } = renderUseCancellationDetails(orders);

    await waitFor(() => expect(result.current.has('order-1')).toBe(true));
    expect(mockGetCancellationRecord).toHaveBeenCalledTimes(1);
  });

  it('leaves out a revoked order whose cancellation record is not found', async () => {
    mockGetCancellationRecord.mockResolvedValue(undefined);
    const orders = [{ id: 'order-1', status: 'revoked' }];

    const { result } = renderUseCancellationDetails(orders);

    await waitFor(() =>
      expect(mockGetCancellationRecord).toHaveBeenCalledTimes(1),
    );
    expect(result.current.size).toBe(0);
  });

  it('leaves out a revoked order whose cancellation record carries no details', async () => {
    mockGetCancellationRecord.mockResolvedValue(
      cancellationRecord({
        reasonCode: undefined,
        requester: undefined,
        authoredOn: undefined,
      }),
    );
    const orders = [{ id: 'order-1', status: 'revoked' }];

    const { result } = renderUseCancellationDetails(orders);

    await waitFor(() =>
      expect(mockGetCancellationRecord).toHaveBeenCalledTimes(1),
    );
    expect(result.current.size).toBe(0);
  });

  it('leaves out a revoked order when fetching its record fails and keeps the others', async () => {
    mockGetCancellationRecord.mockImplementation(async (orderId) => {
      if (orderId === 'broken') throw new Error('network error');
      return cancellationRecord();
    });
    const orders = [
      { id: 'broken', status: 'revoked' },
      { id: 'working', status: 'revoked' },
    ];

    const { result } = renderUseCancellationDetails(orders);

    await waitFor(() => expect(result.current.has('working')).toBe(true));
    expect(result.current.has('broken')).toBe(false);
  });

  it('returns an empty map for an empty list', () => {
    const { result } = renderUseCancellationDetails([]);

    expect(result.current.size).toBe(0);
    expect(mockGetCancellationRecord).not.toHaveBeenCalled();
  });

  it('keeps the same map between renders when nothing changed', async () => {
    mockGetCancellationRecord.mockResolvedValue(cancellationRecord());
    const orders = [{ id: 'order-1', status: 'revoked' }];

    const { result, rerender } = renderUseCancellationDetails(orders);
    await waitFor(() => expect(result.current.has('order-1')).toBe(true));

    const before = result.current;
    rerender();

    expect(result.current).toBe(before);
  });
});
