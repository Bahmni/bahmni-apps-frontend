import {
  getAdmissionLocationDetail,
  getAdmissionLocations,
  getBedById,
  getBedsByPatient,
  getFormattedPatientById,
  getSqlSearchRows,
} from '@bahmni/services';
import { useUserPrivilege } from '@bahmni/widgets';
import { screen } from '@testing-library/react';
import type { Mock as JestMock } from 'jest-mock';
import { buildBedsPath } from '../../constants/routes';
import {
  toBedResponse,
  toDetailResponse,
  toWardEntries,
} from '../../domain/__tests__/apiFixtures';
import { layoutItem } from '../../domain/__tests__/factories';
import { toAppPath } from '../../domain/navigation';
import type { BedDetails } from '../../types/bed';
import { availableBed, occupiedBed, patientRef } from './bedPageFixtures';

/** A module mock whose answers each test arranges (the `jest` namespace is not available to the lib typecheck). */
type Mock = JestMock<(...args: never[]) => Promise<unknown>>;
const asMock = (fn: unknown): Mock => fn as Mock;

// The page test files mock these modules (`jest.mock` in each file); this helper only arranges their answers.
export const mockWards = asMock(getAdmissionLocations);
export const mockDetail = asMock(getAdmissionLocationDetail);
export const mockBedDetails = asMock(getBedById);
export const mockPatientBed = asMock(getBedsByPatient);
export const mockRoomList = asMock(getSqlSearchRows);
export const mockDemographics = asMock(getFormattedPatientById);
export const mockPrivileges = asMock(useUserPrivilege);

export const patientUrl = (uuid: string, search = '') =>
  `${toAppPath(buildBedsPath({ patientUuid: uuid }))}${search}`;
export const SCOPE = '?ward=W-GEN&room=Room-1';

export const P1 = patientRef('P1', {
  identifier: 'ABC100001',
  name: 'Name P1',
});
export const P2 = patientRef('P2', {
  identifier: 'ABC200002',
  name: 'Name P2',
});

export const bedDetails = (
  bedId: number,
  overrides: Partial<BedDetails> = {},
): BedDetails => ({
  bedId,
  bedNumber: `G${bedId}`,
  bedTypeName: null,
  roomName: 'Room-1',
  wardUuid: 'W-GEN',
  wardName: 'General Ward',
  physicalLocationUuid: 'L1',
  patients: [],
  ...overrides,
});

const generalWard = {
  uuid: 'W-GEN',
  name: 'General Ward',
  totalBeds: 7,
  occupiedBeds: 2,
  bedLayouts: [
    availableBed(1, { roomName: 'Room-1' }),
    occupiedBed(2, P1, { roomName: 'Room-1' }),
    availableBed(7, { roomName: 'Room-1' }),
    occupiedBed(8, P2, { roomName: 'Room-1' }),
    availableBed(9, { roomName: 'Room-1' }),
    layoutItem({
      bedId: 20,
      bedNumber: 'H20',
      columnNumber: 1,
      roomName: 'Room-2',
    }),
  ],
};
const pediatricWard = {
  uuid: 'W-PED',
  name: 'Pediatric Ward',
  totalBeds: 1,
  occupiedBeds: 0,
  bedLayouts: [availableBed(30, { roomName: 'Peds-1' })],
};

export const bed = (name: RegExp) => screen.findByRole('button', { name });

/** Default answers of the mocked services: two wards, patients P1 (bed 2) and P2 (bed 8) in Room-1, P3 in Peds-1. */
export const arrangeBedServices = () => {
  mockPrivileges.mockReturnValue({ userPrivileges: [] });
  mockDemographics.mockImplementation((uuid: string) =>
    Promise.resolve({
      id: uuid,
      fullName: `Name ${uuid}`,
      identifier: `ABC-${uuid}`,
      gender: 'female',
      birthDate: '1990-01-01',
    }),
  );
  mockWards.mockResolvedValue(
    toWardEntries([
      { uuid: 'W-GEN', name: 'General Ward', totalBeds: 7, occupiedBeds: 2 },
      { uuid: 'W-PED', name: 'Pediatric Ward', totalBeds: 1, occupiedBeds: 0 },
    ]),
  );
  mockDetail.mockImplementation((uuid: string) =>
    Promise.resolve(
      toDetailResponse(uuid === 'W-PED' ? pediatricWard : generalWard),
    ),
  );
  mockBedDetails.mockImplementation((bedId: number) =>
    Promise.resolve(toBedResponse(bedDetails(bedId))),
  );
  const bedsFor = (patientUuid: string) => {
    if (patientUuid === 'P1') {
      return [bedDetails(2, { patients: [{ ...P1 }] })];
    }
    if (patientUuid === 'P2') {
      return [bedDetails(8, { patients: [{ ...P2 }] })];
    }
    if (patientUuid === 'P3') {
      return [
        bedDetails(30, {
          roomName: 'Peds-1',
          wardUuid: 'W-PED',
          wardName: 'Pediatric Ward',
        }),
      ];
    }
    return [];
  };
  mockPatientBed.mockImplementation((patientUuid: string) =>
    Promise.resolve(bedsFor(patientUuid).map(toBedResponse)),
  );
};
