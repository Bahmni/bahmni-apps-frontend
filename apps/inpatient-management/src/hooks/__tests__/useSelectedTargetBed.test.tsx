import {
  getAdmissionLocationDetail,
  getAdmissionLocations,
  getBedById,
  getBedsByPatient,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  type NavigateFunction,
} from 'react-router';
import { INPATIENT_ROUTES, buildBedsPath } from '../../constants/routes';
import {
  toBedResponse,
  toDetailResponse,
  toWardEntries,
} from '../../domain/__tests__/apiFixtures';
import { layoutItem } from '../../domain/__tests__/factories';
import { toAppPath } from '../../domain/navigation';
import type { BedDetails } from '../../types/bed';
import { useSelectedTargetBed } from '../useSelectedTargetBed';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
  getBedById: jest.fn(),
  getBedsByPatient: jest.fn(),
}));

const mockWards = getAdmissionLocations as jest.Mock;
const mockDetail = getAdmissionLocationDetail as jest.Mock;
const mockBedDetails = getBedById as jest.Mock;
const mockPatientBed = getBedsByPatient as jest.Mock;

const PATIENT = (search = '?ward=W&room=R') =>
  `${toAppPath(buildBedsPath({ patientUuid: 'P1' }))}${search}`;
const BED_ROUTE = `${toAppPath(buildBedsPath({ bedId: 8 }))}?ward=W&room=R`;

const person = (uuid: string) => ({
  uuid,
  identifier: `ID-${uuid}`,
  name: `Name ${uuid}`,
  gender: 'F',
  age: 30,
});

const bedDetails = (bedId: number, patientUuid: string | null): BedDetails => ({
  bedId,
  bedNumber: `G${bedId}`,
  bedTypeName: null,
  roomName: 'R',
  wardUuid: 'W',
  wardName: 'General Ward',
  physicalLocationUuid: 'L',
  patients: patientUuid ? [person(patientUuid)] : [],
});

type Api = ReturnType<typeof useSelectedTargetBed>;
interface Probe {
  api: Api;
  url: string;
  navigate: NavigateFunction;
}

const setup = (entries: string[]) => {
  const probe = {} as Probe;
  const Harness = () => {
    probe.api = useSelectedTargetBed();
    const { pathname, search } = useLocation();
    probe.url = `${pathname}${search}`;
    probe.navigate = useNavigate();
    return null;
  };
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
        <Routes>
          {[
            INPATIENT_ROUTES.beds,
            INPATIENT_ROUTES.bedById,
            INPATIENT_ROUTES.bedByPatient,
          ].map((path) => (
            <Route key={path} path={toAppPath(path)} element={<Harness />} />
          ))}
          <Route path="*" element={<Harness />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return probe;
};

beforeEach(() => {
  mockWards.mockResolvedValue(
    toWardEntries([
      { uuid: 'W', name: 'General Ward', totalBeds: 3, occupiedBeds: 2 },
    ]),
  );
  mockDetail.mockResolvedValue(
    toDetailResponse({
      uuid: 'W',
      name: 'General Ward',
      totalBeds: 3,
      occupiedBeds: 2,
      bedLayouts: [
        layoutItem({
          bedId: 2,
          bedNumber: 'G2',
          status: 'OCCUPIED',
          columnNumber: 1,
          roomName: 'R',
          patient: person('P1'),
        }),
        layoutItem({
          bedId: 7,
          bedNumber: 'G7',
          status: 'AVAILABLE',
          columnNumber: 2,
          roomName: 'R',
        }),
        layoutItem({
          bedId: 8,
          bedNumber: 'G8',
          status: 'OCCUPIED',
          columnNumber: 3,
          roomName: 'R',
          patient: person('P2'),
        }),
      ],
    }),
  );
  mockPatientBed.mockResolvedValue([toBedResponse(bedDetails(2, 'P1'))]);
  mockBedDetails.mockResolvedValue(toBedResponse(bedDetails(8, 'P2')));
});

afterEach(() => jest.clearAllMocks());

describe('useSelectedTargetBed', () => {
  it('DEF-BED-02, BM-BED-13: selecting an AVAILABLE bed in patient context replaces the URL with ?bed=7 (no history entry) and selects it', async () => {
    // No ?ward&room in the URL: the context comes from the own bed and a patient-mode click must not add them.
    const probe = setup(['/elsewhere', PATIENT('')]);
    await waitFor(() => expect(probe.api.selectedBed?.bedId).toBe(2));

    act(() => probe.api.selectBed(7));

    expect(probe.url).toBe(PATIENT('?bed=7'));
    await waitFor(() => expect(probe.api.selectedBed?.bedId).toBe(7));
    act(() => void probe.navigate(-1));
    expect(probe.url).toBe('/elsewhere');
  });

  it('BM-BED-57: selectedBed follows the URL: the ?bed= bed on the patient route (the exact contract object), the path bed on the bed route', async () => {
    const patientProbe = setup([PATIENT('?ward=W&room=R&bed=7')]);
    await waitFor(() => expect(patientProbe.api.selectedBed).not.toBeNull());
    expect(patientProbe.api.selectedBed).toEqual({
      bedId: 7,
      bedNumber: 'G7',
      status: 'AVAILABLE',
      wardUuid: 'W',
      wardName: 'General Ward',
      roomName: 'R',
    });

    const bedProbe = setup([BED_ROUTE]);
    await waitFor(() => expect(bedProbe.api.selectedBed?.bedId).toBe(8));
  });

  it('DEF-BED-25, BM-BED-56: clearSelectedBed removes bed, keeps ward and room, and selects nothing for a patient without a bed', async () => {
    mockPatientBed.mockResolvedValue([]);
    const probe = setup([PATIENT('?ward=W&room=R&bed=7')]);
    await waitFor(() => expect(probe.api.selectedBed?.bedId).toBe(7));

    act(() => probe.api.clearSelectedBed());

    expect(probe.url).toBe(PATIENT());
    await waitFor(() => expect(probe.api.selectedBed).toBeNull());
  });

  it('clearSelectedBed changes nothing on the bed route or when bed is absent', async () => {
    const bedProbe = setup([BED_ROUTE]);
    await waitFor(() => expect(bedProbe.api.selectedBed?.bedId).toBe(8));
    act(() => bedProbe.api.clearSelectedBed());
    expect(bedProbe.url).toBe(BED_ROUTE);

    const patientProbe = setup([PATIENT()]);
    await waitFor(() => expect(patientProbe.api.selectedBed?.bedId).toBe(2));
    act(() => patientProbe.api.clearSelectedBed());
    expect(patientProbe.url).toBe(PATIENT());
  });

  it('a bed that is not in the displayed room is ignored: no navigation, selection unchanged', async () => {
    const probe = setup([PATIENT()]);
    await waitFor(() => expect(probe.api.selectedBed?.bedId).toBe(2));

    act(() => probe.api.selectBed(99));

    expect(probe.url).toBe(PATIENT());
    expect(probe.api.selectedBed?.bedId).toBe(2);
  });

  it('selectBed before the ward detail has loaded is ignored: nothing is displayed to select from', () => {
    mockDetail.mockReturnValue(new Promise(() => undefined));
    const probe = setup([PATIENT()]);

    act(() => probe.api.selectBed(7));

    expect(probe.url).toBe(PATIENT());
    expect(probe.api.selectedBed).toBeNull();
  });

  it('clearSelectedBed leaves a URL without a query when bed was the only parameter (ward and room derived from the patient bed)', async () => {
    const probe = setup([PATIENT('?bed=7')]);
    await waitFor(() => expect(probe.api.selectedBed?.bedId).toBe(7));

    act(() => probe.api.clearSelectedBed());

    expect(probe.url).toBe(PATIENT(''));
  });
});
