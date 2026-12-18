import { getUserLoginLocation } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { mapInpatientError } from '../../domain/errors';
import { getVisitLocation } from '../../services/visit';
import { useVisitLocation } from '../useVisitLocation';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getUserLoginLocation: jest.fn(),
}));
jest.mock('../../services/visit', () => ({ getVisitLocation: jest.fn() }));

const mockLoginLocation = getUserLoginLocation as jest.Mock;
const mockGetVisitLocation = getVisitLocation as jest.Mock;

const setup = () => {
  // The client default retries failed queries with a delay: a derived failure must not wait for it.
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
};

afterEach(() => {
  mockLoginLocation.mockReset();
  mockGetVisitLocation.mockReset();
});

describe('useVisitLocation', () => {
  it('DEF-DATA-08 / DEF-DATA-18 / BM-DATA-39: without the login-location cookie the hook fails with locationMissing and asks the server nothing', async () => {
    mockLoginLocation.mockImplementation(() => {
      throw new Error('cookie missing');
    });
    const { wrapper } = setup();

    const { result } = renderHook(() => useVisitLocation(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mapInpatientError(result.current.error)).toEqual({
      kind: 'locationMissing',
      messageKey: 'INPATIENT_DATA_ERROR_LOCATION_MISSING',
      retryable: false,
    });
    expect(mockGetVisitLocation).not.toHaveBeenCalled();
  });

  it('BM-DATA-39: with the cookie the query is keyed by the login location uuid and resolves the visit location', async () => {
    mockLoginLocation.mockReturnValue({ uuid: 'L1', name: 'Ward' });
    mockGetVisitLocation.mockResolvedValue({ uuid: 'VL1' });
    const { client, wrapper } = setup();

    const { result } = renderHook(() => useVisitLocation(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockGetVisitLocation).toHaveBeenCalledWith('L1');
    expect(result.current.data).toEqual({ uuid: 'VL1' });
    expect(
      client
        .getQueryCache()
        .find({ queryKey: ['inpatient', 'visitLocation', 'L1'] }),
    ).toBeDefined();
  });
});
