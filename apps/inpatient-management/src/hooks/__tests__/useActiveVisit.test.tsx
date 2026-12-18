import { getUserLoginLocation } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  getActiveVisits,
  getVisitLocation,
  getVisitSummary,
} from '../../services/visit';
import { useActiveVisit } from '../useActiveVisit';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getUserLoginLocation: jest.fn(),
}));
jest.mock('../../services/visit', () => ({
  getActiveVisits: jest.fn(),
  getVisitLocation: jest.fn(),
  getVisitSummary: jest.fn(),
}));

const mockLoginLocation = getUserLoginLocation as jest.Mock;
const mockVisits = getActiveVisits as jest.Mock;
const mockVisitLocation = getVisitLocation as jest.Mock;
const mockSummary = getVisitSummary as jest.Mock;

const visit = (uuid: string, locationUuid: string) => ({
  uuid,
  visitTypeName: 'IPD',
  startDatetime: null,
  stopDatetime: null,
  locationUuid,
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

afterEach(() => {
  [mockLoginLocation, mockVisits, mockVisitLocation, mockSummary].forEach(
    (mock) => mock.mockReset(),
  );
});

describe('useActiveVisit', () => {
  it('DEF-DATA-08 / FR-DATA-021: waits for the visit location, then summarises the last visit at that location', async () => {
    mockLoginLocation.mockReturnValue({ uuid: 'L1', name: 'Ward' });
    let resolveLocation: (location: { uuid: string }) => void = () => undefined;
    mockVisitLocation.mockReturnValue(
      new Promise((resolve) => {
        resolveLocation = resolve;
      }),
    );
    mockVisits.mockResolvedValue([
      visit('a', 'VL1'),
      visit('b', 'VL2'),
      visit('c', 'VL1'),
    ]);
    mockSummary.mockResolvedValue({ uuid: 'c', visitType: 'IPD' });

    const { result } = renderHook(() => useActiveVisit('p1'), { wrapper });
    expect(result.current.isSuccess).toBe(false);
    expect(mockVisits).not.toHaveBeenCalled();

    await act(async () => resolveLocation({ uuid: 'VL1' }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockSummary).toHaveBeenCalledWith('c');
    expect(result.current.data).toMatchObject({ uuid: 'c' });
  });

  it('FR-DATA-021: when the visit location cannot be resolved it falls back to the last open visit overall', async () => {
    mockLoginLocation.mockImplementation(() => {
      throw new Error('cookie missing');
    });
    mockVisits.mockResolvedValue([visit('a', 'VL1'), visit('b', 'VL2')]);
    mockSummary.mockResolvedValue({ uuid: 'b', visitType: 'IPD' });

    const { result } = renderHook(() => useActiveVisit('p1'), { wrapper });
    expect(result.current.isSuccess).toBe(false);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockSummary).toHaveBeenCalledWith('b');
  });

  it('FR-DATA-021 / FR-DATA-033: no open visit resolves null without a summary request, and no patient means no request at all', async () => {
    mockLoginLocation.mockReturnValue({ uuid: 'L1', name: 'Ward' });
    mockVisitLocation.mockResolvedValue({ uuid: 'VL1' });
    mockVisits.mockResolvedValue([visit('a', 'VL2')]);

    const { result } = renderHook(() => useActiveVisit('p1'), { wrapper });
    expect(result.current.isSuccess).toBe(false);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toBeNull();
    expect(mockSummary).not.toHaveBeenCalled();

    mockVisits.mockClear();
    const idle = renderHook(() => useActiveVisit(undefined), { wrapper });
    expect(idle.result.current.fetchStatus).toBe('idle');
    expect(mockVisits).not.toHaveBeenCalled();
  });
});
