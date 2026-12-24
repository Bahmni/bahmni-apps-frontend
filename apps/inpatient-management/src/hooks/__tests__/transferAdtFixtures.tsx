import {
  assignBed,
  createAdtEncounter,
  createDischargeEncounter,
  getAdmissionLocationDetail,
  getBedById,
  getBedsByPatient,
  getOpenVisitsByPatient,
  getVisitTypes,
} from '@bahmni/services';
import type { BedResponse, OpenVisitResponse } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { Mock as JestMock } from 'jest-mock';
import type { ReactNode } from 'react';
import {
  admitBedResponse,
  encounterConfigFixture,
} from '../../domain/__tests__/admitFixtures';
import { toDetailResponse } from '../../domain/__tests__/apiFixtures';
import { layoutItem } from '../../domain/__tests__/factories';
import type {
  DischargeInput,
  DischargeOutcome,
  TransferInput,
  TransferMutationInput,
  TransferOutcome,
} from '../../domain/transferTypes';
import { readLoginLocationUuid } from '../../services/loginLocation';
import { useDischargePatient } from '../useDischargePatient';
import { useSelectedTargetBed } from '../useSelectedTargetBed';
import { useTransferPatient } from '../useTransferPatient';
import { useVisitLocation } from '../useVisitLocation';

export type AsyncMock = JestMock<(...args: never[]) => Promise<unknown>>;
export type SyncMock = JestMock<(...args: never[]) => unknown>;
const asAsync = (fn: unknown): AsyncMock => fn as AsyncMock;
const asSync = (fn: unknown): SyncMock => fn as SyncMock;

// The test files `jest.mock` these modules; this helper only arranges their answers.
export const mockVisitList = asAsync(getOpenVisitsByPatient);
export const mockVisitTypes = asAsync(getVisitTypes);
export const mockBed = asAsync(getBedById);
export const mockLayout = asAsync(getAdmissionLocationDetail);
export const mockCreateTransfer = asAsync(createAdtEncounter);
export const mockAssign = asAsync(assignBed);
export const mockBedsOfPatient = asAsync(getBedsByPatient);
export const mockDischarge = asAsync(createDischargeEncounter);
export const mockLocation = asSync(readLoginLocationUuid);
export const mockSelected = asSync(useSelectedTargetBed);
export const mockVisitLocation = asSync(useVisitLocation);

export const TO_BED = { bedId: 8, bedNumber: 'G4', wardUuid: 'w1' };

export const FROM_BED = {
  bedId: 6,
  bedNumber: 'G2',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

export const TARGET = {
  bedId: 8,
  bedNumber: 'G4',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

export const openVisit = (
  overrides: Partial<OpenVisitResponse> = {},
): OpenVisitResponse => ({
  uuid: 'v1',
  startDatetime: '2026-01-01',
  stopDatetime: null,
  visitType: { name: 'IPD', display: 'IPD' },
  location: { uuid: 'vloc' },
  ...overrides,
});

export const bedResponse = (bedId = 8, bedNumber = 'G4'): BedResponse =>
  admitBedResponse({ bedId, bedNumber });

export const layoutResponse = (
  status: 'AVAILABLE' | 'OCCUPIED' = 'AVAILABLE',
) =>
  toDetailResponse({
    uuid: 'w1',
    name: 'General Ward',
    totalBeds: 1,
    occupiedBeds: 0,
    bedLayouts: [layoutItem({ bedId: 8, status })],
  });

export const encounterConfig = () =>
  encounterConfigFixture({
    encounterTypes: {
      ADMISSION: 'admission-uuid',
      TRANSFER: 'transfer-uuid',
      DISCHARGE: 'discharge-uuid',
    },
  });

export const admission = {
  encounterUuid: 'e1',
  visitUuid: 'v1',
  patientUuid: 'p1',
};

export const transferInput = (
  overrides: Partial<TransferInput> = {},
): TransferMutationInput => ({
  mode: 'transfer',
  patientUuid: 'p1',
  from: FROM_BED,
  to: TARGET,
  noteText: '',
  noteConcept: null,
  ...overrides,
});

export const dischargeInput = (
  overrides: Partial<DischargeInput> = {},
): DischargeInput => ({
  patientUuid: 'p1',
  bed: {
    bedId: 7,
    bedNumber: 'G3',
    wardUuid: 'w1',
    wardName: 'General Ward',
    roomName: 'General Ward Room-1',
  },
  noteText: '',
  noteConcept: null,
  ...overrides,
});

/** The failure a refused request produces (the shared client rethrows with an axios-like cause). */
export const failedRequest = (status: number, data?: unknown): Error =>
  Object.assign(new Error('The server encountered an error.'), {
    cause: Object.assign(new Error('Request failed'), {
      isAxiosError: true,
      response: { status, data },
    }),
  });

export const arrangeAdtMocks = (clearSelectedBed: unknown): void => {
  mockVisitList.mockResolvedValue([openVisit()]);
  mockVisitTypes.mockResolvedValue(encounterConfig());
  mockBed.mockResolvedValue(bedResponse());
  mockLayout.mockResolvedValue(layoutResponse());
  mockCreateTransfer.mockResolvedValue(admission);
  mockAssign.mockResolvedValue(bedResponse());
  mockBedsOfPatient.mockResolvedValue([bedResponse(7, 'G3')]);
  mockDischarge.mockResolvedValue(admission);
  mockLocation.mockReturnValue('loc-1');
  mockSelected.mockReturnValue({ clearSelectedBed });
  mockVisitLocation.mockReturnValue({ data: { uuid: 'vloc' } });
};

const clientWithSpy = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const invalidated: unknown[] = [];
  const invalidate = client.invalidateQueries.bind(client);
  client.invalidateQueries = (filters, options) => {
    invalidated.push(filters?.queryKey);
    return invalidate(filters, options);
  };
  return { client, invalidated };
};

const wrapperOf = (client: QueryClient) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

export const setupTransfer = () => {
  const { client, invalidated } = clientWithSpy();
  const rendered = renderHook(() => useTransferPatient(), {
    wrapper: wrapperOf(client),
  });
  const run = async (
    input: TransferMutationInput,
  ): Promise<TransferOutcome> => {
    const outcome = await act(() => rendered.result.current.mutateAsync(input));
    return outcome;
  };
  return { client, invalidatedKeys: () => invalidated, run, rendered };
};

export const setupDischarge = () => {
  const { client, invalidated } = clientWithSpy();
  const rendered = renderHook(() => useDischargePatient(), {
    wrapper: wrapperOf(client),
  });
  const run = async (input: DischargeInput): Promise<DischargeOutcome> => {
    const outcome = await act(() => rendered.result.current.mutateAsync(input));
    return outcome;
  };
  return { client, invalidatedKeys: () => invalidated, run, rendered };
};

export interface NotificationRecord {
  type: string;
  title: string;
  message: string;
  timeout?: number;
}

export const notificationsOf = (spy: {
  mock: { calls: unknown[][] };
}): NotificationRecord[] =>
  spy.mock.calls.map(([notification]) => notification as NotificationRecord);
