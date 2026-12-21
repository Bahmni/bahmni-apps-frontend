import { getBedById } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { mapInpatientError } from '../../domain/errors';
import { useBedDetails } from '../useBedDetails';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getBedById: jest.fn(),
}));

const mockGetBedDetails = getBedById as jest.Mock;

// The client default retries failed queries with a delay: a derived failure must not wait for it.
const client = new QueryClient();
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

afterEach(() => {
  mockGetBedDetails.mockReset();
  client.clear();
});

describe('useBedDetails', () => {
  it('DEF-DATA-03 / BM-DATA-24: an invalid route id fails with the derived invalidInput error and no request is made', async () => {
    const { result } = renderHook(() => useBedDetails('abc'), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.data).toBeUndefined();
    expect(mapInpatientError(result.current.error)).toEqual({
      kind: 'invalidInput',
      messageKey: 'INPATIENT_DATA_ERROR_INVALID_INPUT',
      retryable: false,
    });
    expect(mockGetBedDetails).not.toHaveBeenCalled();
  });

  it('BM-DATA-24: without a route id the hook stays idle with no error and no request', () => {
    const { result } = renderHook(() => useBedDetails(undefined), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.isError).toBe(false);
    expect(mockGetBedDetails).not.toHaveBeenCalled();
  });

  it('FR-DATA-010: a valid numeric route id reads that bed', async () => {
    mockGetBedDetails.mockResolvedValue({ bedId: 12, bedNumber: 'B12' });

    const { result } = renderHook(() => useBedDetails('12'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockGetBedDetails).toHaveBeenCalledWith(12);
    expect(result.current.data).toMatchObject({ bedId: 12 });
  });
});
