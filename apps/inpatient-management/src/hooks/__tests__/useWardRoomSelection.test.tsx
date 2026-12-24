import { getAdmissionLocations } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  MemoryRouter,
  useLocation,
  useNavigate,
  type Location,
  type NavigateFunction,
} from 'react-router';
import { INPATIENT_ROUTES, buildBedsPath } from '../../constants/routes';
import { toAppPath } from '../../domain/navigation';
import type { BedDetails } from '../../types/bed';
import { useWardRoomSelection } from '../useWardRoomSelection';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getAdmissionLocations: jest.fn(),
}));

const mockGetWards = getAdmissionLocations as jest.Mock;

const BEDS = toAppPath(INPATIENT_ROUTES.beds);
const BED_ROUTE = toAppPath(buildBedsPath({ bedId: 9 }));
const PATIENT_ROUTE = toAppPath(buildBedsPath({ patientUuid: 'P1' }));

const ward = (uuid: string) => ({
  ward: { uuid, name: uuid },
  totalBeds: 1,
  occupiedBeds: 0,
});

const bed = (overrides: Partial<BedDetails> = {}): BedDetails => ({
  bedId: 9,
  bedNumber: 'G5',
  bedTypeName: null,
  roomName: 'Room-1',
  wardUuid: 'W1',
  wardName: 'General Ward',
  physicalLocationUuid: 'L1',
  patients: [],
  ...overrides,
});

interface Probe {
  location: Location;
  navigate: NavigateFunction;
}

const setup = (
  entries: string[],
  contextBed: BedDetails | null = null,
  initialIndex = entries.length - 1,
) => {
  const probe = {} as Probe;
  const Probe = () => {
    probe.location = useLocation();
    probe.navigate = useNavigate();
    return null;
  };
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={entries} initialIndex={initialIndex}>
        {children}
        <Probe />
      </MemoryRouter>
    </QueryClientProvider>
  );
  const view = renderHook(() => useWardRoomSelection(contextBed), { wrapper });
  return { ...view, probe };
};

const url = (probe: Probe) =>
  `${probe.location.pathname}${probe.location.search}`;

beforeEach(() => {
  mockGetWards.mockResolvedValue([ward('W1'), ward('W2'), ward('E')]);
});

afterEach(() => mockGetWards.mockReset());

describe('useWardRoomSelection', () => {
  it('FR-WARD-005: a room click writes the ward that came from the bed context', async () => {
    const { result, probe } = setup([BED_ROUTE], bed());
    await waitFor(() => expect(result.current.wardUuid).toBe('W1'));

    act(() => result.current.selectRoom('Room-2'));

    expect(url(probe)).toBe(`${BEDS}?ward=W1&room=Room-2`);
  });

  it('DEF-WARD-14 / BM-WARD-10: clicking the selected room changes nothing, keeps the bed and adds no history entry', () => {
    const { result, probe } = setup(
      [BEDS, `${BEDS}?ward=W&room=R&bed=7`],
      null,
      1,
    );

    act(() => result.current.selectRoom('R'));

    expect(url(probe)).toBe(`${BEDS}?ward=W&room=R&bed=7`);
    act(() => void probe.navigate(-1));
    expect(url(probe)).toBe(BEDS);
  });

  it('OQ-P1: clicking the ward that is already the only selection adds no history entry', () => {
    const { result, probe } = setup([BEDS, `${BEDS}?ward=W1`], null, 1);

    act(() => result.current.selectWard('W1'));

    act(() => void probe.navigate(-1));
    expect(url(probe)).toBe(BEDS);
  });

  it('BM-WARD-11, BM-WARD-15 (no navigation): deriving the selection from the URL or from the bed context never navigates', async () => {
    const fromUrl = setup([`${BEDS}?ward=W1&room=Room-1`]);
    const urlKey = fromUrl.probe.location.key;
    const fromBed = setup([BED_ROUTE], bed());
    const bedKey = fromBed.probe.location.key;
    await waitFor(() => expect(fromBed.result.current.wardUuid).toBe('W1'));

    expect(url(fromBed.probe)).toBe(BED_ROUTE);
    expect(fromBed.probe.location.key).toBe(bedKey);
    expect(fromUrl.probe.location.key).toBe(urlKey);
  });

  it('BM-WARD-19, BM-WARD-21: from the bed route a ward click leaves it for the beds route under the app mount and keeps unrelated params', () => {
    const { result, probe } = setup([`${BED_ROUTE}?foo=1`]);

    act(() => result.current.selectWard('W2'));

    expect(url(probe)).toBe(`${BEDS}?foo=1&ward=W2`);
  });

  it('BM-WARD-20: on the patient route a room click keeps the path and changes only the search', () => {
    const { result, probe } = setup([`${PATIENT_ROUTE}?ward=W`]);

    act(() => result.current.selectRoom('R2'));

    expect(probe.location.pathname).toBe(PATIENT_ROUTE);
    expect(probe.location.search).toBe('?ward=W&room=R2');
  });

  it('DEF-WARD-20 / BM-WARD-36, BM-WARD-44: Back restores the previous ward and room and the selection follows the URL', () => {
    const { result, probe } = setup([BEDS]);
    act(() => result.current.selectWard('A'));
    act(() => result.current.selectRoom('X'));
    act(() => result.current.selectWard('B'));
    expect(url(probe)).toBe(`${BEDS}?ward=B`);

    act(() => void probe.navigate(-1));
    expect(url(probe)).toBe(`${BEDS}?ward=A&room=X`);
    expect(result.current.wardUuid).toBe('A');
    expect(result.current.roomName).toBe('X');

    act(() => void probe.navigate(-1));
    expect(url(probe)).toBe(`${BEDS}?ward=A`);
    expect(result.current.wardUuid).toBe('A');
    expect(result.current.roomName).toBeNull();
  });

  it('DEF-WARD-19 / BM-WARD-43: clicking the context ward on the patient route derives the patient room again, another ward has none', async () => {
    const { result, probe } = setup(
      [`${PATIENT_ROUTE}?ward=W1&room=Room-2`],
      bed(),
    );
    await waitFor(() => expect(mockGetWards).toHaveBeenCalled());

    act(() => result.current.selectWard('W1'));
    expect(url(probe)).toBe(`${PATIENT_ROUTE}?ward=W1`);
    await waitFor(() => expect(result.current.roomName).toBe('Room-1'));

    act(() => result.current.selectWard('W2'));
    expect(url(probe)).toBe(`${PATIENT_ROUTE}?ward=W2`);
    expect(result.current.roomName).toBeNull();
  });
});
