import {
  getOpenVisitsByPatient,
  getUserLoginLocation,
  getVisitLocationUUID,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useActiveVisitsAtLocation } from '../useActiveVisitsAtLocation';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getUserLoginLocation: jest.fn(),
  getOpenVisitsByPatient: jest.fn(),
  getVisitLocationUUID: jest.fn(),
}));

const mockLoginLocation = getUserLoginLocation as jest.Mock;
const mockVisits = getOpenVisitsByPatient as jest.Mock;
const mockVisitLocation = getVisitLocationUUID as jest.Mock;

const visit = (uuid: string, locationUuid: string | null) => ({
  uuid,
  visitType: { name: 'IPD' },
  startDatetime: null,
  stopDatetime: null,
  location: locationUuid === null ? null : { uuid: locationUuid },
});

let client: QueryClient;

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mockLoginLocation.mockReturnValue({ uuid: 'L1', name: 'Ward' });
  mockVisitLocation.mockResolvedValue({ uuid: 'VL1' });
});

afterEach(() => {
  [mockLoginLocation, mockVisits, mockVisitLocation].forEach((mock) =>
    mock.mockReset(),
  );
});

describe('useActiveVisitsAtLocation', () => {
  it('BM-LINK-03: the FIRST open visit at the visit location wins, in server order', async () => {
    mockVisits.mockResolvedValue([
      visit('A', 'OTHER'),
      visit('B', 'VL1'),
      visit('C', 'VL1'),
    ]);

    const { result } = renderHook(() => useActiveVisitsAtLocation('p1'), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ visitUuid: 'B' });
    expect(mockVisits).toHaveBeenCalledTimes(1);
    expect(mockVisits).toHaveBeenCalledWith('p1');
  });

  it('DEF-LINK-05, BM-LINK-05: no visit and a visit without a location are tolerated, never throwing', async () => {
    mockVisits.mockResolvedValue([visit('A', null), visit('B', 'OTHER')]);

    const { result } = renderHook(() => useActiveVisitsAtLocation('p1'), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ visitUuid: '' });
  });

  it('FR-LINK-003: the visits are not requested until the visit location has resolved', async () => {
    let resolveLocation: (location: { uuid: string }) => void = () => undefined;
    mockVisitLocation.mockReturnValue(
      new Promise((resolve) => {
        resolveLocation = resolve;
      }),
    );
    mockVisits.mockResolvedValue([visit('B', 'VL1')]);

    const { result } = renderHook(() => useActiveVisitsAtLocation('p1'), {
      wrapper,
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockVisits).not.toHaveBeenCalled();

    resolveLocation({ uuid: 'VL1' });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ visitUuid: 'B' });
  });

  it('BM-LINK-09: another patient is another key, and the cached entry stays the ADT chains’ visit list', async () => {
    mockVisits.mockImplementation((patientUuid: string) =>
      Promise.resolve(
        patientUuid === 'p1'
          ? [visit('B', 'VL1')]
          : [visit('D', 'VL1'), visit('E', 'VL1')],
      ),
    );

    const { result, rerender } = renderHook(
      ({ patientUuid }) => useActiveVisitsAtLocation(patientUuid),
      { wrapper, initialProps: { patientUuid: 'p1' } },
    );
    await waitFor(() =>
      expect(result.current.data).toEqual({ visitUuid: 'B' }),
    );

    rerender({ patientUuid: 'p2' });
    await waitFor(() =>
      expect(result.current.data).toEqual({ visitUuid: 'D' }),
    );

    expect(mockVisits).toHaveBeenLastCalledWith('p2');
    expect(client.getQueryData(['inpatient', 'visits', 'p2'])).toEqual([
      expect.objectContaining({ uuid: 'D', locationUuid: 'VL1' }),
      expect.objectContaining({ uuid: 'E', locationUuid: 'VL1' }),
    ]);
    expect(client.getQueryData(['inpatient', 'visits', 'p1'])).toEqual([
      expect.objectContaining({ uuid: 'B' }),
    ]);
  });
});
