import {
  assignBed,
  createAdtEncounter,
  endVisitAndCreateAdtEncounter,
  getAdmissionLocationDetail,
  getBedById,
  getVisitTypes,
} from '@bahmni/services';
import type { AdtEncounterRequest } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { Mock as JestMock } from 'jest-mock';
import type { ReactNode } from 'react';
import {
  admitBedResponse,
  encounterConfigFixture,
  visitSummaryFixture,
} from '../../domain/__tests__/admitFixtures';
import { toDetailResponse } from '../../domain/__tests__/apiFixtures';
import { layoutItem } from '../../domain/__tests__/factories';
import { useInpatientConfig } from '../../providers/inpatientConfig';
import type {
  AdmitChainInput,
  AdmitInput,
  AdmitOutcome,
} from '../../services/admitChain';
import { readLoginLocationUuid } from '../../services/loginLocation';
import { useAdmitPatient } from '../useAdmitPatient';
import { useSelectedTargetBed } from '../useSelectedTargetBed';

/** Module mocks whose answers each test arranges (the `jest` namespace is not available to the lib typecheck). */
export type AsyncMock = JestMock<(...args: never[]) => Promise<unknown>>;
export type SyncMock = JestMock<(...args: never[]) => unknown>;
const asAsync = (fn: unknown): AsyncMock => fn as AsyncMock;
const asSync = (fn: unknown): SyncMock => fn as SyncMock;

// The test files `jest.mock` these modules; this helper only arranges their answers.
export const mockBed = asAsync(getBedById);
export const mockLayout = asAsync(getAdmissionLocationDetail);
export const mockCreate = asAsync(createAdtEncounter);
export const mockEndVisit = asAsync(endVisitAndCreateAdtEncounter);
export const mockAssign = asAsync(assignBed);
export const mockEncounterConfig = asAsync(getVisitTypes);
export const mockLocation = asSync(readLoginLocationUuid);
export const mockSelected = asSync(useSelectedTargetBed);
export const mockConfig = asSync(useInpatientConfig);

export const BED = {
  bedId: 8,
  bedNumber: 'G4',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'Room-1',
};
/** The cached view model of the free bed (cache seeds) and the API answers of the mocked clients. */
export const freeBed = {
  bedId: 8,
  bedNumber: 'G4',
  wardUuid: 'w1',
  patients: [],
};
export const freeBedResponse = admitBedResponse();
export const layout = (status: 'AVAILABLE' | 'OCCUPIED' = 'AVAILABLE') => ({
  uuid: 'w1',
  name: 'General Ward',
  totalBeds: 1,
  occupiedBeds: 0,
  bedLayouts: [layoutItem({ bedId: 8, status })],
});
export const layoutResponse = (
  status: 'AVAILABLE' | 'OCCUPIED' = 'AVAILABLE',
) => toDetailResponse(layout(status));
export const admission = {
  encounterUuid: 'e1',
  visitUuid: 'v1',
  patientUuid: 'p1',
};

export const admit = (
  overrides: Partial<AdmitInput> = {},
): AdmitChainInput => ({
  mode: 'admit',
  patientUuid: 'p1',
  selectedBed: BED,
  branch: 'plain',
  visitSummary: visitSummaryFixture(),
  noteText: '',
  noteConcept: null,
  infoToastAfterConvert: false,
  ...overrides,
});
export const retry = (bed = BED): AdmitChainInput => ({
  mode: 'retry',
  pending: {
    patientUuid: 'p1',
    encounterUuid: 'e1',
    bedId: bed.bedId,
    bedNumber: bed.bedNumber,
    wardUuid: bed.wardUuid,
  },
});

/** The shared client rethrows `new Error(message, { cause: axiosError })`; mirrors `errors.test.ts`. */
export const failedRequest = (status: number, data?: unknown): Error =>
  Object.assign(new Error('The server encountered an error.'), {
    cause: Object.assign(new Error('Request failed'), {
      isAxiosError: true,
      response: { status, data },
    }),
  });

/** The default answers of every module mock; `clearSelectedBed` is the spy of the test. */
export const arrangeHookMocks = (clearSelectedBed: unknown): void => {
  mockBed.mockResolvedValue(freeBedResponse);
  mockLayout.mockResolvedValue(layoutResponse());
  mockCreate.mockResolvedValue(admission);
  mockEndVisit.mockResolvedValue(admission);
  mockAssign.mockResolvedValue(freeBedResponse);
  mockEncounterConfig.mockResolvedValue(encounterConfigFixture());
  mockLocation.mockReturnValue('loc-1');
  mockSelected.mockReturnValue({ clearSelectedBed });
  mockConfig.mockReturnValue({ inpatientConfig: { defaultVisitType: 'IPD' } });
};

/** Renders the hook on a client that never considers a read fresh, so only an explicit `staleTime: 0` of the chain does (BM-ADMIT-53). */
export const setup = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const invalidated: unknown[] = [];
  const invalidate = client.invalidateQueries.bind(client);
  client.invalidateQueries = (filters, options) => {
    invalidated.push(filters?.queryKey);
    return invalidate(filters, options);
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const rendered = renderHook(() => useAdmitPatient(), { wrapper });
  // An async function: `act` alone returns a thenable whose rejection can resolve before the mutation has announced it.
  const run = async (input: AdmitChainInput): Promise<AdmitOutcome> => {
    const outcome = await act(() => rendered.result.current.mutateAsync(input));
    return outcome;
  };
  return { client, invalidatedKeys: () => invalidated, run, rendered };
};

/** What a `useNotification().addNotification` spy received. */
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

/** The request body of a call of an encounter service mock (the typed mocks see their arguments as `never`). */
export const bodyOfCall = (
  mock: AsyncMock,
  call: number,
): AdtEncounterRequest =>
  mock.mock.calls[call][0] as unknown as AdtEncounterRequest;
