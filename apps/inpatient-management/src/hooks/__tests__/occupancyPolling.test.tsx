import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { getBedByPatient, getBedDetails } from '../../services/bed';
import { getAdmissionLocationDetail } from '../../services/ward';
import { getRoomPatientList } from '../../services/wardList';
import { useBedDetails } from '../useBedDetails';
import { usePatientBed } from '../usePatientBed';
import { useRoomPatientList } from '../useRoomPatientList';
import { useWardDetail } from '../useWardDetail';

jest.mock('../../services/ward', () => ({
  getAdmissionLocationDetail: jest.fn(),
}));
jest.mock('../../services/bed', () => ({
  getBedDetails: jest.fn(),
  getBedByPatient: jest.fn(),
}));
jest.mock('../../services/wardList', () => ({ getRoomPatientList: jest.fn() }));

const cases: Array<[string, () => unknown, jest.Mock]> = [
  [
    'useWardDetail',
    () => useWardDetail('w1'),
    getAdmissionLocationDetail as jest.Mock,
  ],
  ['useBedDetails', () => useBedDetails('12'), getBedDetails as jest.Mock],
  ['usePatientBed', () => usePatientBed('p1'), getBedByPatient as jest.Mock],
  [
    'useRoomPatientList',
    () => useRoomPatientList('handler', 'Room-1'),
    getRoomPatientList as jest.Mock,
  ],
];

afterEach(() => jest.useRealTimers());

describe('occupancy queries', () => {
  it.each(cases)(
    'BM-DATA-46: %s refetches every 30 seconds while the tab is visible',
    async (_name, useHook, service) => {
      jest.useFakeTimers();
      const mockService = service;
      mockService.mockReset();
      mockService.mockResolvedValue({ headings: [], rows: [], bedLayouts: [] });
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
