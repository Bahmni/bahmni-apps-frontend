import { getFormattedPatientById } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { INPATIENT_ROUTES, buildBedsPath } from '../../constants/routes';
import { toAppPath } from '../../domain/navigation';
import { patientRef } from '../../pages/__tests__/bedPageFixtures';
import { getBedByPatient, getBedDetails } from '../../services/bed';
import type { BedDetails } from '../../services/bed';
import {
  getAdmissionLocationDetail,
  getAdmissionLocations,
} from '../../services/ward';
import { useBedPanelPatient } from '../useBedPanelPatient';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getFormattedPatientById: jest.fn(),
}));
jest.mock('../../services/ward', () => ({
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
}));
jest.mock('../../services/bed', () => ({
  getBedDetails: jest.fn(),
  getBedByPatient: jest.fn(),
}));

const mockDemographics = getFormattedPatientById as jest.Mock;
const mockBedDetails = getBedDetails as jest.Mock;
const mockPatientBed = getBedByPatient as jest.Mock;

const bedDetails = (patientUuids: string[]): BedDetails => ({
  bedId: 9,
  bedNumber: 'G9',
  bedTypeName: null,
  roomName: 'Room-1',
  wardUuid: 'W',
  wardName: 'General Ward',
  physicalLocationUuid: 'L',
  patients: patientUuids.map((uuid) => patientRef(uuid)),
});

type Panel = ReturnType<typeof useBedPanelPatient>;

const setup = (url: string) => {
  const result = {} as { current: Panel };
  const Harness = () => {
    result.current = useBedPanelPatient();
    return null;
  };
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          {[
            INPATIENT_ROUTES.beds,
            INPATIENT_ROUTES.bedById,
            INPATIENT_ROUTES.bedByPatient,
          ].map((path) => (
            <Route key={path} path={toAppPath(path)} element={<Harness />} />
          ))}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return result;
};

beforeEach(() => {
  (getAdmissionLocations as jest.Mock).mockResolvedValue([]);
  (getAdmissionLocationDetail as jest.Mock).mockResolvedValue(null);
  mockPatientBed.mockResolvedValue(null);
  mockDemographics.mockResolvedValue({ id: 'P1', fullName: 'Name P1' });
});

afterEach(() => jest.clearAllMocks());

describe('useBedPanelPatient', () => {
  it('FR-BED-010: patient mode uses the route patient and requests its demographics once', async () => {
    const result = setup(toAppPath(buildBedsPath({ patientUuid: 'P1' })));

    await waitFor(() => expect(result.current.demographics.data).toBeDefined());
    expect(result.current.patientUuid).toBe('P1');
    expect(mockDemographics).toHaveBeenCalledTimes(1);
    expect(mockDemographics).toHaveBeenCalledWith('P1');
  });

  it('FR-BED-010: bed mode uses the first occupant of the route bed, and no patient when the bed is free', async () => {
    mockBedDetails.mockResolvedValue(bedDetails(['P7', 'P8']));
    const occupied = setup(toAppPath(buildBedsPath({ bedId: 9 })));
    await waitFor(() => expect(occupied.current.patientUuid).toBe('P7'));

    mockBedDetails.mockResolvedValue(bedDetails([]));
    mockDemographics.mockClear();
    const free = setup(toAppPath(buildBedsPath({ bedId: 10 })));
    await waitFor(() => expect(mockBedDetails).toHaveBeenCalledTimes(2));
    expect(free.current.patientUuid).toBeNull();
    expect(mockDemographics).not.toHaveBeenCalledWith(null);
  });

  it('none mode has no patient and requests nothing', async () => {
    const result = setup(toAppPath(INPATIENT_ROUTES.beds));

    expect(result.current.patientUuid).toBeNull();
    expect(result.current.mode).toBe('none');
    expect(mockDemographics).not.toHaveBeenCalled();
  });

  it('DEF-DATA-03, BM-BED-20: an invalid bed id makes no request and is reported as invalid', async () => {
    const result = setup(`${toAppPath('/ward-management/beds/bed')}/abc`);

    await waitFor(() => expect(result.current.hasInvalidBedId).toBe(true));
    expect(mockBedDetails).not.toHaveBeenCalled();
    expect(mockDemographics).not.toHaveBeenCalled();
  });
});
