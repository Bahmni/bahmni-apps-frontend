import {
  getAdmissionLocationDetail,
  getAdmissionLocations,
  getBedById,
  getBedsByPatient,
  getFormattedPatientById,
} from '@bahmni/services';
import { useUserPrivilege } from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { subMonths } from 'date-fns';
import type { Mock as JestMock } from 'jest-mock';
import { MemoryRouter, Route, Routes } from 'react-router';
import { INPATIENT_ROUTES, buildBedsPath } from '../../../constants/routes';
import {
  toBedResponse,
  toDetailResponse,
  toWardEntries,
} from '../../../domain/__tests__/apiFixtures';
import { toAppPath } from '../../../domain/navigation';
import {
  availableBed,
  occupiedBed,
  patientRef,
  tagMap,
} from '../../../pages/__tests__/bedPageFixtures';
import { BedDetailsPanel, type BedDetailsPanelSlots } from '../BedDetailsPanel';

/** A module mock whose answers each test arranges (the `jest` namespace is not available to the lib typecheck). */
type Mock = JestMock<(...args: never[]) => Promise<unknown>>;
const asMock = (fn: unknown): Mock => fn as Mock;

// The panel test files mock these modules (`jest.mock` in each file); this helper only arranges their answers.
export const mockDemographics = asMock(getFormattedPatientById);
export const mockPrivileges = asMock(useUserPrivilege);
export const mockBedDetails = asMock(getBedById);
export const mockPatientBed = asMock(getBedsByPatient);

export const SCOPE = '?ward=W&room=R';
export const patientUrl = (search = SCOPE) =>
  `${toAppPath(buildBedsPath({ patientUuid: 'P1' }))}${search}`;
export const bedUrl = (bedId: number) =>
  `${toAppPath(buildBedsPath({ bedId }))}${SCOPE}`;

export const demographics = (overrides = {}) => ({
  id: 'P1',
  fullName: 'Jane Doe',
  identifier: 'ABC100001',
  gender: 'male',
  birthDate: subMonths(new Date(), 14).toISOString().slice(0, 10),
  ...overrides,
});

export const renderPanel = (url: string, slots: BedDetailsPanelSlots = {}) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          {[
            INPATIENT_ROUTES.beds,
            INPATIENT_ROUTES.bedById,
            INPATIENT_ROUTES.bedByPatient,
          ].map((path) => (
            <Route
              key={path}
              path={toAppPath(path)}
              element={<BedDetailsPanel slots={slots} />}
            />
          ))}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

export const valueOf = (label: string): HTMLElement =>
  screen.getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement;

export const bedDetails = (bedId: number) => ({
  bedId,
  bedNumber: `G${bedId}`,
  bedTypeName: null,
  roomName: 'R',
  wardUuid: 'W',
  wardName: 'General Ward',
  physicalLocationUuid: 'L',
  patients: [],
});

/** Default answers: ward W with room R (beds 1, 7 tagged, 8 in conflict), P1 without a bed, a male patient aged 14 months. */
export const arrangePanelServices = () => {
  asMock(getAdmissionLocations).mockResolvedValue(
    toWardEntries([
      { uuid: 'W', name: 'General Ward', totalBeds: 3, occupiedBeds: 1 },
    ]),
  );
  asMock(getAdmissionLocationDetail).mockResolvedValue(
    toDetailResponse({
      uuid: 'W',
      name: 'General Ward',
      totalBeds: 3,
      occupiedBeds: 1,
      bedLayouts: [
        availableBed(1, { roomName: 'R' }),
        availableBed(7, {
          roomName: 'R',
          bedTagMaps: [tagMap('Oxygen', 2), tagMap('ICU', 1)],
        }),
        occupiedBed(8, patientRef('P2'), { roomName: 'R', occupantCount: 2 }),
      ],
    }),
  );
  mockPatientBed.mockResolvedValue([]);
  mockBedDetails.mockImplementation((bedId: number) =>
    Promise.resolve(toBedResponse(bedDetails(bedId))),
  );
  mockDemographics.mockResolvedValue(demographics());
  mockPrivileges.mockReturnValue({ userPrivileges: [] });
};
