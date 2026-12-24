import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { VisitCheck } from '../../domain/transferTypes';
import { useDischargeVisitCheck } from '../useDischargeVisitCheck';
import {
  failedRequest,
  mockVisitList,
  mockVisitLocation,
  notificationsOf,
  openVisit,
} from './transferAdtFixtures';

const mockAddNotification = jest.fn();

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useNotification: () => ({ addNotification: mockAddNotification }),
}));
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getOpenVisitsByPatient: jest.fn(),
}));
jest.mock('../useVisitLocation');

const setup = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const rendered = renderHook(() => useDischargeVisitCheck(), { wrapper });
  const run = async (patientUuid: string): Promise<VisitCheck> =>
    act(async () => rendered.result.current.mutateAsync(patientUuid));
  return { client, run, rendered };
};

beforeEach(() => {
  jest.resetAllMocks();
  mockVisitLocation.mockReturnValue({ data: { uuid: 'vloc' } });
});

const lastNotification = () => notificationsOf(mockAddNotification).at(-1);

describe('useDischargeVisitCheck', () => {
  it('BM-DISCH-03, DEF-DISCH-02: no open visit is reported as such', async () => {
    mockVisitList.mockResolvedValue([]);
    const { run } = setup();

    await expect(run('p1')).resolves.toEqual({
      ok: false,
      kind: 'no-active-visit',
    });
  });

  it('BM-DISCH-05, DEF-DISCH-05: picks the LAST open visit at the login visit location and the last overall when the location is unknown', async () => {
    const visits = [
      openVisit({ uuid: 'a', location: { uuid: 'X' } }),
      openVisit({ uuid: 'b', location: { uuid: 'vloc' } }),
      openVisit({ uuid: 'c', location: { uuid: 'vloc' } }),
      openVisit({ uuid: 'd', location: { uuid: 'Y' } }),
    ];
    mockVisitList.mockResolvedValue(visits);
    const { run } = setup();
    await expect(run('p1')).resolves.toEqual({
      ok: true,
      visitUuid: 'c',
      visitTypeName: 'IPD',
    });

    mockVisitLocation.mockReturnValue({ data: undefined });
    const { run: runWithoutLocation } = setup();
    await expect(runWithoutLocation('p1')).resolves.toEqual({
      ok: true,
      visitUuid: 'd',
      visitTypeName: 'IPD',
    });
  });

  it('BM-DISCH-04, DEF-DISCH-03: a failed lookup raises the visit-check error with no result', async () => {
    mockVisitList.mockRejectedValue(failedRequest(500));
    const { run } = setup();

    await expect(run('p1')).rejects.toThrow();

    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'error',
        title: 'Discharge error',
        message: "Could not check the patient's visit. Please try again.",
      }),
    );
    expect(lastNotification()?.timeout).toBeUndefined();
  });
});
