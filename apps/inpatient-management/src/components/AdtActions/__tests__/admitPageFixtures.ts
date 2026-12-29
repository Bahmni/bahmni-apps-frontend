import {
  assignBed,
  createAdtEncounter,
  endVisitAndCreateAdtEncounter,
  getOpenVisitsByPatient,
  getVisitLocationUUID,
  getVisitSummary,
  getVisitTypes,
  searchConceptByName,
} from '@bahmni/services';
import type { Mock as JestMock } from 'jest-mock';
import {
  encounterConfigFixture,
  visitSummaryFixture,
} from '../../../domain/__tests__/admitFixtures';
import { toBedResponse } from '../../../domain/__tests__/apiFixtures';
import {
  P2,
  arrangeBedServices,
  bedDetails,
  mockBedDetails,
  mockDetail,
  mockPatientBed,
  mockPrivileges,
} from '../../../pages/__tests__/bedPageServices';

/** A module mock whose answers each test arranges (the `jest` namespace is not available to the lib typecheck). */
type Mock = JestMock<(...args: never[]) => Promise<unknown>>;
const asMock = (fn: unknown): Mock => fn as Mock;

// The test files `jest.mock` these modules; this helper only arranges their answers.
const mockAssign = asMock(assignBed);
export const mockCreate = asMock(createAdtEncounter);
const mockEncounterConfig = asMock(getVisitTypes);
const mockConcept = asMock(searchConceptByName);
const mockVisits = asMock(getOpenVisitsByPatient);
const mockSummary = asMock(getVisitSummary);
const mockVisitLocation = asMock(getVisitLocationUUID);

export const ALL = [
  'Assign Beds',
  'Edit Admission Locations',
  'Edit Encounters',
];

export const arrangeAdmit = (): void => {
  arrangeBedServices();
  // Per call, not module state: each test starts with the patient still without a bed.
  let admitted = false;
  mockPrivileges.mockReturnValue({
    userPrivileges: ALL.map((name) => ({ name })),
  });
  const bedsFor = (patientUuid: string) => {
    if (patientUuid === 'P2') {
      return [bedDetails(8, { patients: [{ ...P2 }] })];
    }
    if (patientUuid === 'P4' && admitted) {
      return [bedDetails(7)];
    }
    return [];
  };
  mockPatientBed.mockImplementation((patientUuid: string) =>
    Promise.resolve(bedsFor(patientUuid).map(toBedResponse)),
  );
  mockVisitLocation.mockResolvedValue({ uuid: 'L1' });
  mockVisits.mockResolvedValue([
    {
      uuid: 'v1',
      visitType: { name: 'IPD' },
      startDatetime: null,
      stopDatetime: null,
      location: { uuid: 'L1' },
    },
  ]);
  mockSummary.mockResolvedValue(visitSummaryFixture());
  mockEncounterConfig.mockResolvedValue(encounterConfigFixture());
  mockConcept.mockResolvedValue({
    uuid: 'c1',
    name: { name: 'Adt Notes' },
    datatype: { display: 'Text' },
  });
  mockCreate.mockResolvedValue({
    encounterUuid: 'e1',
    visitUuid: 'v1',
    patientUuid: 'P4',
  });
  mockAssign.mockImplementation(() => {
    admitted = true;
    return Promise.resolve(toBedResponse(bedDetails(7)));
  });
  asMock(endVisitAndCreateAdtEncounter).mockResolvedValue({
    encounterUuid: 'e1',
    visitUuid: 'v2',
    patientUuid: 'P4',
  });
  // The ward layout counts one more occupied bed once the patient has been admitted.
  const baseDetail = mockDetail.getMockImplementation() as unknown as (
    uuid: string,
  ) => Promise<{
    occupiedBeds: number;
    bedLayouts: Array<{ bedId: number | null }>;
  }>;
  mockDetail.mockImplementation(async (uuid: string) => {
    const layout = await baseDetail(uuid);
    return admitted && uuid === 'W-GEN'
      ? {
          ...layout,
          occupiedBeds: layout.occupiedBeds + 1,
          bedLayouts: layout.bedLayouts.map((item) =>
            item.bedId === 7
              ? { ...item, status: 'OCCUPIED', patients: [{ uuid: 'P4' }] }
              : item,
          ),
        }
      : layout;
  });
  // Bed reads: free before the assignment, holding the patient after it (the verification read).
  mockBedDetails.mockImplementation((bedId: number) =>
    Promise.resolve(
      toBedResponse(
        bedDetails(bedId, {
          patients: admitted && bedId === 7 ? [{ ...P2, uuid: 'P4' }] : [],
        }),
      ),
    ),
  );
};

/** The ipd config of the demo with the ADT notes concept; `onAdmissionForwardTo` only when given. */
export const config = (onAdmissionForwardTo?: string) => ({
  defaultVisitType: 'IPD',
  dashboard: { conceptName: 'Adt Notes' },
  ...(onAdmissionForwardTo !== undefined && { onAdmissionForwardTo }),
});
