import {
  assignBed,
  createAdtEncounter,
  endVisitAndCreateAdtEncounter,
  getAdmissionLocationDetail,
  getBedById,
  getVisitTypes,
  getOpenVisitsByPatient,
  getBedsByPatient,
  createDischargeEncounter,
  searchConceptByName,
} from '@bahmni/services';
import { useUserPrivilege } from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  render,
  screen,
  within,
  type RenderResult,
} from '@testing-library/react';
import type { Mock as JestMock } from 'jest-mock';
import {
  admitBedResponse,
  encounterConfigFixture,
  visitSummaryFixture,
} from '../../../domain/__tests__/admitFixtures';
import { toDetailResponse } from '../../../domain/__tests__/apiFixtures';
import { layoutItem } from '../../../domain/__tests__/factories';
import { useActiveVisit } from '../../../hooks/useActiveVisit';
import { useBedLayoutContext } from '../../../hooks/useBedLayoutContext';
import { usePatientBed } from '../../../hooks/usePatientBed';
import { usePatientDemographics } from '../../../hooks/usePatientDemographics';
import { useSelectedTargetBed } from '../../../hooks/useSelectedTargetBed';
import { useVisitLocation } from '../../../hooks/useVisitLocation';
import { useInpatientConfig } from '../../../providers/inpatientConfig';
import { AdtActions } from '../AdtActions';

/** Module mocks whose answers each test arranges (the `jest` namespace is not available to the lib typecheck). */
type AsyncMock = JestMock<(...args: never[]) => Promise<unknown>>;
type SyncMock = JestMock<(...args: never[]) => unknown>;
const asAsync = (fn: unknown): AsyncMock => fn as AsyncMock;
const asSync = (fn: unknown): SyncMock => fn as SyncMock;

// The test files `jest.mock` these modules; this helper only arranges their answers.
export const mockPrivileges = asSync(useUserPrivilege);
export const mockLayoutContext = asSync(useBedLayoutContext);
export const mockVisit = asSync(useActiveVisit);
export const mockPatientBed = asSync(usePatientBed);
export const mockDemographics = asSync(usePatientDemographics);
export const mockSelected = asSync(useSelectedTargetBed);
export const mockConfig = asSync(useInpatientConfig);
export const mockConcept = asAsync(searchConceptByName);
export const mockVisitLocation = asSync(useVisitLocation);
export const mockBed = asAsync(getBedById);
export const mockLayout = asAsync(getAdmissionLocationDetail);
export const mockAssign = asAsync(assignBed);
export const mockCreate = asAsync(createAdtEncounter);
export const mockEndVisit = asAsync(endVisitAndCreateAdtEncounter);
export const mockEncounterConfig = asAsync(getVisitTypes);
export const mockVisitList = asAsync(getOpenVisitsByPatient);
export const mockBedsOfPatient = asAsync(getBedsByPatient);
export const mockDischarge = asAsync(createDischargeEncounter);

export const ALL = [
  'Assign Beds',
  'Edit Admission Locations',
  'Edit Encounters',
];
export const SELECTED = {
  bedId: 8,
  bedNumber: 'G4',
  status: 'AVAILABLE',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};
/** The API answers of the mocked clients (`beds/{id}`, the ward layout). */
const freeBed = admitBedResponse();
export const layoutOf = (bedId: number) =>
  toDetailResponse({
    uuid: 'w1',
    name: 'General Ward',
    totalBeds: 1,
    occupiedBeds: 0,
    bedLayouts: [layoutItem({ bedId, status: 'AVAILABLE' })],
  });

/** The shared client rethrows `new Error(message, { cause: axiosError })`; mirrors `errors.test.ts`. */
export const failedRequest = (status: number): Error =>
  Object.assign(new Error('The server encountered an error.'), {
    cause: Object.assign(new Error('Request failed'), {
      isAxiosError: true,
      response: { status },
    }),
  });

interface Arrangement {
  privileges?: string[];
  mode?: string;
  visit?: Record<string, unknown>;
  patientBed?: Record<string, unknown>;
  selected?: typeof SELECTED | null;
  config?: Record<string, unknown>;
}

export const arrange = ({
  privileges = ALL,
  mode = 'patient',
  visit = { isSuccess: true, isError: false, data: visitSummaryFixture() },
  patientBed = { isSuccess: true, data: null },
  selected = SELECTED,
  config = { defaultVisitType: 'IPD', dashboard: { conceptName: 'Adt Notes' } },
}: Arrangement = {}): void => {
  mockPrivileges.mockReturnValue({
    userPrivileges: privileges.map((name) => ({ name })),
  });
  mockLayoutContext.mockReturnValue({ mode, patientUuid: 'p1' });
  mockVisit.mockReturnValue({ refetch: () => undefined, ...visit });
  mockPatientBed.mockReturnValue(patientBed);
  mockDemographics.mockReturnValue({
    isSuccess: true,
    data: { fullName: 'ZZ SpikeOne', identifier: 'ABC200002' },
  });
  mockSelected.mockReturnValue({
    selectedBed: selected,
    clearSelectedBed: () => undefined,
  });
  mockVisitLocation.mockReturnValue({ data: { uuid: 'vloc' } });
  mockConfig.mockReturnValue({ inpatientConfig: config });
};

/** The answers every test starts from: an IPD patient without a bed, bed G4 free, all privileges. */
export const arrangeDefaults = (): void => {
  mockConcept.mockResolvedValue({
    uuid: 'c1',
    name: { name: 'Adt Notes' },
    datatype: { display: 'Text' },
  });
  mockEncounterConfig.mockResolvedValue(
    encounterConfigFixture({
      encounterTypes: {
        ADMISSION: 'admission-uuid',
        TRANSFER: 'transfer-uuid',
        DISCHARGE: 'discharge-uuid',
      },
    }),
  );
  mockBed.mockResolvedValue(freeBed);
  mockLayout.mockResolvedValue(layoutOf(8));
  mockCreate.mockResolvedValue({
    encounterUuid: 'e1',
    visitUuid: 'v1',
    patientUuid: 'p1',
  });
  mockEndVisit.mockResolvedValue({
    encounterUuid: 'e1',
    visitUuid: 'v2',
    patientUuid: 'p1',
  });
  mockAssign.mockResolvedValue(freeBed);
  mockVisitList.mockResolvedValue([
    {
      uuid: 'v1',
      startDatetime: '2026-01-01',
      stopDatetime: null,
      visitType: { name: 'IPD', display: 'IPD' },
      location: { uuid: 'vloc' },
    },
  ]);
  mockBedsOfPatient.mockResolvedValue([
    admitBedResponse({ bedId: 8, bedNumber: 'G4' }),
  ]);
  mockDischarge.mockResolvedValue({
    encounterUuid: 'd1',
    visitUuid: 'v1',
    patientUuid: 'p1',
  });
  arrange();
};

export const renderRow = (): RenderResult & { rerenderRow: () => void } => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  // A new element each time: React skips a re-render for an identical element.
  const tree = () => (
    <QueryClientProvider client={client}>
      <AdtActions />
    </QueryClientProvider>
  );
  const view = render(tree());
  // The mocked selection hook does not re-render by itself: the real one does when the URL changes.
  return { ...view, rerenderRow: () => view.rerender(tree()) };
};

/** The Admit button of the open Admit Summary (the toolbar button has the same name). */
export const dialogAdmit = async (): Promise<HTMLElement> =>
  within(
    await screen.findByRole('dialog', { name: 'Admit Summary' }),
  ).getByRole('button', { name: 'Admit' });

export const admitButton = (): HTMLElement =>
  screen.getByRole('button', { name: 'Admit' });
