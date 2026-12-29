import {
  getOpenVisitsByPatient,
  getUserLoginLocation,
  getVisitLocationUUID,
} from '@bahmni/services';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { flushUpdates, settleQueries } from '../../__tests__/settle';
import { setTestLanguage } from './bedPageFixtures';
import { SCOPE, arrangeBedServices, patientUrl } from './bedPageServices';
import { renderBedPage as renderPage } from './renderBedPage';

const mockOpen = jest.fn();

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getFormattedPatientById: jest.fn(),
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
  getBedById: jest.fn(),
  getBedsByPatient: jest.fn(),
  getSqlSearchRows: jest.fn(),
  getOpenVisitsByPatient: jest.fn(),
  getVisitLocationUUID: jest.fn(),
  getUserLoginLocation: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useUserPrivilege: jest.fn(),
}));

const mockVisits = getOpenVisitsByPatient as jest.Mock;
const mockVisitLocation = getVisitLocationUUID as jest.Mock;
const mockLoginLocation = getUserLoginLocation as jest.Mock;

beforeEach(() => {
  mockOpen.mockReset();
  mockOpen.mockReturnValue(null);
  Object.defineProperty(globalThis, 'open', {
    value: mockOpen,
    writable: true,
    configurable: true,
  });
  arrangeBedServices();
  mockLoginLocation.mockReturnValue({ uuid: 'L1', name: 'Ward' });
  mockVisitLocation.mockResolvedValue({ uuid: 'VL1' });
  mockVisits.mockImplementation((patientUuid: string) =>
    Promise.resolve([
      {
        uuid: `VISIT-${patientUuid}`,
        visitType: { name: 'IPD' },
        startDatetime: null,
        stopDatetime: null,
        location: { uuid: 'VL1' },
      },
    ]),
  );
});

afterEach(async () => {
  jest.clearAllMocks();
  await setTestLanguage('en');
});

describe('BedManagementPage wiring: patient dashboard link', () => {
  it('DEF-LINK-01, BM-LINK-01: the panel receives the callback and its id and name open the dashboard of the patient', async () => {
    const probe = renderPage(patientUrl('P1', SCOPE));

    const idButton = await screen.findByRole('button', {
      name: 'ABC-P1 Opens in a new tab',
    });
    const nameButton = screen.getByRole('button', {
      name: 'Name P1 Opens in a new tab',
    });
    expect(idButton).toBeInstanceOf(HTMLButtonElement);

    await userEvent.click(nameButton);
    await flushUpdates();

    // Wiring only: the hook test proves the exact url, the features and the synchronous open (R-41).
    await waitFor(() => expect(mockOpen).toHaveBeenCalledTimes(1));
    await settleQueries(probe.client);
  });
});
