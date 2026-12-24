import { getBedById, getBedsByPatient } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { INPATIENT_ROUTES, buildBedsPath } from '../../constants/routes';
import { toBedResponse } from '../../domain/__tests__/apiFixtures';
import { toAppPath } from '../../domain/navigation';
import type { BedDetails } from '../../types/bed';
import { useWardContextBed } from '../useWardContextBed';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getBedById: jest.fn(),
  getBedsByPatient: jest.fn(),
}));

const mockGetBed = getBedById as jest.Mock;
const mockGetPatientBed = getBedsByPatient as jest.Mock;

const bed: BedDetails = {
  bedId: 9,
  bedNumber: 'G5',
  bedTypeName: null,
  roomName: 'Room-1',
  wardUuid: 'W1',
  wardName: 'General Ward',
  physicalLocationUuid: 'L1',
  patients: [],
};

const setup = (path: string) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          {[
            INPATIENT_ROUTES.beds,
            INPATIENT_ROUTES.bedById,
            INPATIENT_ROUTES.bedByPatient,
          ].map((route) => (
            <Route key={route} path={toAppPath(route)} element={children} />
          ))}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return renderHook(() => useWardContextBed(), { wrapper });
};

afterEach(() => {
  mockGetBed.mockReset();
  mockGetPatientBed.mockReset();
});

describe('useWardContextBed', () => {
  it('FR-WARD-027: on the bed route the bed of the id is the context, pending until it loads', async () => {
    mockGetBed.mockResolvedValue(toBedResponse(bed));
    const { result } = setup(toAppPath(buildBedsPath({ bedId: 9 })));

    expect(result.current).toEqual({
      contextBed: null,
      isContextPending: true,
    });
    await waitFor(() => expect(result.current.contextBed).toEqual(bed));

    expect(result.current.isContextPending).toBe(false);
    expect(mockGetBed).toHaveBeenCalledWith(9);
    expect(mockGetPatientBed).not.toHaveBeenCalled();
  });

  it('BM-WARD-18: on the patient route the bed of the patient is the context, and a patient without a bed has none', async () => {
    mockGetPatientBed.mockResolvedValue([toBedResponse(bed)]);
    const withBed = setup(toAppPath(buildBedsPath({ patientUuid: 'P1' })));
    await waitFor(() => expect(withBed.result.current.contextBed).toEqual(bed));
    expect(mockGetPatientBed).toHaveBeenCalledWith('P1', undefined);
    expect(mockGetBed).not.toHaveBeenCalled();

    mockGetPatientBed.mockResolvedValue([]);
    const withoutBed = setup(toAppPath(buildBedsPath({ patientUuid: 'P2' })));
    await waitFor(() =>
      expect(withoutBed.result.current.isContextPending).toBe(false),
    );
    expect(withoutBed.result.current.contextBed).toBeNull();
  });

  it('FR-WARD-027: on the beds route there is no context and nothing is requested', () => {
    const { result } = setup(toAppPath(INPATIENT_ROUTES.beds));

    expect(result.current).toEqual({
      contextBed: null,
      isContextPending: false,
    });
    expect(mockGetBed).not.toHaveBeenCalled();
    expect(mockGetPatientBed).not.toHaveBeenCalled();
  });

  it('FR-WARD-027: a bed that cannot be read gives no context and is not pending', async () => {
    mockGetBed.mockRejectedValue(new Error('boom'));
    const { result } = setup(toAppPath(buildBedsPath({ bedId: 9 })));

    await waitFor(() => expect(result.current.isContextPending).toBe(false));

    expect(result.current.contextBed).toBeNull();
  });
});
