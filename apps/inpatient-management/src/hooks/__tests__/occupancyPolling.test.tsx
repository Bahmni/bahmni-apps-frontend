import {
  getAdmissionLocationDetail,
  getBedById,
  getBedsByPatient,
  getSqlSearchRows,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useBedDetails } from '../useBedDetails';
import { usePatientBed } from '../usePatientBed';
import { useRoomPatientList } from '../useRoomPatientList';
import { useWardDetail } from '../useWardDetail';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getAdmissionLocationDetail: jest.fn(),
  getBedById: jest.fn(),
  getBedsByPatient: jest.fn(),
  getSqlSearchRows: jest.fn(),
}));

// Each case: the hook, the package function it reads, and an API-shaped response of that function.
const cases: Array<[string, () => unknown, jest.Mock, unknown]> = [
  [
    'useWardDetail',
    () => useWardDetail('w1'),
    getAdmissionLocationDetail as jest.Mock,
    { ward: { uuid: 'w1', name: 'ICU' }, bedLayouts: [] },
  ],
  [
    'useBedDetails',
    () => useBedDetails('12'),
    getBedById as jest.Mock,
    { bedId: 12, bedNumber: 'B12' },
  ],
  [
    'usePatientBed',
    () => usePatientBed('p1'),
    getBedsByPatient as jest.Mock,
    [{ bedId: 12, bedNumber: 'B12' }],
  ],
  [
    'useRoomPatientList',
    () => useRoomPatientList('handler', 'Room-1'),
    getSqlSearchRows as jest.Mock,
    [{ Bed: 'G1' }],
  ],
];

afterEach(() => jest.useRealTimers());

describe('occupancy queries', () => {
  it.each(cases)(
    'BM-WARD-23, BM-DATA-46: %s refetches every 30 seconds while the tab is visible',
    async (_name, useHook, service, response) => {
      jest.useFakeTimers();
      const mockService = service;
      mockService.mockReset();
      mockService.mockResolvedValue(response);
      const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={new QueryClient()}>
          {children}
        </QueryClientProvider>
      );
      renderHook(useHook, { wrapper });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(0);
      });
      expect(mockService).toHaveBeenCalledTimes(1);

      await act(async () => {
        await jest.advanceTimersByTimeAsync(30_000);
      });

      expect(mockService).toHaveBeenCalledTimes(2);
    },
  );
});
