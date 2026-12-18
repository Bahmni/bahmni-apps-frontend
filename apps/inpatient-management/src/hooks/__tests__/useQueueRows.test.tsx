import { getUserLoginLocation } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MAX_QUERY_RETRIES } from '../../constants/data';
import { mapInpatientError } from '../../domain/errors';
import { getQueueRows } from '../../services/queue';
import { useQueueRows } from '../useQueueRows';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getUserLoginLocation: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  useActivePractitioner: () => ({ practitioner: { uuid: 'pr1' } }),
}));
jest.mock('../../services/queue', () => ({ getQueueRows: jest.fn() }));

const mockLoginLocation = getUserLoginLocation as jest.Mock;
const mockGetQueueRows = getQueueRows as jest.Mock;

const definition = { id: 'toAdmit', searchHandler: 'emrapi.sqlSearch.toAdmit' };

// The client default retries three times with a delay: a derived failure must not use it.
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    {children}
  </QueryClientProvider>
);

afterEach(() => {
  mockLoginLocation.mockReset();
  mockGetQueueRows.mockReset();
});

describe('useQueueRows', () => {
  it('FR-DATA-024: reads the login location and the practitioner and fetches the rows of the queue', async () => {
    mockLoginLocation.mockReturnValue({ uuid: 'L1', name: 'Ward' });
    mockGetQueueRows.mockResolvedValue([
      { uuid: 'p1', hasBeenAdmitted: false },
    ]);

    const { result } = renderHook(() => useQueueRows(definition), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockGetQueueRows).toHaveBeenCalledWith(definition, {
      loginLocationUuid: 'L1',
      providerUuid: 'pr1',
    });
  });

  it('FR-DATA-024: without the login-location cookie it fails at once with locationMissing, without a retry or a request', async () => {
    mockLoginLocation.mockImplementation(() => {
      throw new Error('cookie missing');
    });

    const { result } = renderHook(() => useQueueRows(definition), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mapInpatientError(result.current.error).kind).toBe(
      'locationMissing',
    );
    expect(mockGetQueueRows).not.toHaveBeenCalled();
  });

  it('FR-DATA-024: a failed request is retried up to MAX_QUERY_RETRIES times and then surfaces the error', async () => {
    mockLoginLocation.mockReturnValue({ uuid: 'L1', name: 'Ward' });
    mockGetQueueRows.mockRejectedValue(new Error('server error'));
    const client = new QueryClient({
      defaultOptions: { queries: { retryDelay: 0 } },
    });
    const retryingWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useQueueRows(definition), {
      wrapper: retryingWrapper,
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mockGetQueueRows).toHaveBeenCalledTimes(1 + MAX_QUERY_RETRIES);
  });

  it('FR-DATA-024: without a queue definition nothing is fetched', () => {
    const { result } = renderHook(() => useQueueRows(undefined), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockGetQueueRows).not.toHaveBeenCalled();
  });
});
