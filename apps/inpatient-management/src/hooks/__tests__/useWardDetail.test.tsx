import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { getAdmissionLocationDetail } from '../../services/ward';
import { useWardDetail } from '../useWardDetail';

jest.mock('../../services/ward', () => ({
  getAdmissionLocationDetail: jest.fn(),
}));

const mockGetDetail = getAdmissionLocationDetail as jest.Mock;

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

const bed = (bedId: number, roomName: string) => ({
  rowNumber: 1,
  columnNumber: bedId,
  bedId,
  bedUuid: `b${bedId}`,
  bedNumber: `B${bedId}`,
  status: 'AVAILABLE',
  roomName,
  bedTypeName: null,
  bedTagMaps: [],
  patient: null,
  occupantCount: 0,
});

afterEach(() => mockGetDetail.mockReset());

describe('useWardDetail', () => {
  it('FR-DATA-032: requests the ward and exposes its layout grouped into rooms', async () => {
    mockGetDetail.mockResolvedValue({
      uuid: 'w1',
      name: 'ICU',
      totalBeds: 5,
      occupiedBeds: 2,
      bedLayouts: [bed(1, '10'), bed(2, '2')],
    });

    const { result } = renderHook(() => useWardDetail('w1'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockGetDetail).toHaveBeenCalledWith('w1');
    expect(result.current.data).toMatchObject({
      totalBeds: 5,
      occupiedBeds: 2,
    });
    expect(result.current.data?.rooms).toHaveLength(2);
  });

  it('FR-DATA-033: without a ward uuid nothing is fetched', () => {
    const { result } = renderHook(() => useWardDetail(undefined), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockGetDetail).not.toHaveBeenCalled();
  });
});
