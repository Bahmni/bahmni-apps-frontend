import { getVisitSummary } from '@bahmni/services';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { arrangeAdmit } from '../../components/AdtActions/__tests__/admitPageFixtures';
import {
  ipdDetailsFixture,
  visitSummaryFixture,
} from '../../domain/__tests__/admitFixtures';
import { bed, patientUrl, SCOPE } from './bedPageServices';
import { renderBedPage } from './renderBedPage';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getFormattedPatientById: jest.fn(),
  searchConceptByName: jest.fn(),
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
  getBedById: jest.fn(),
  getBedsByPatient: jest.fn(),
  assignBed: jest.fn(),
  getSqlSearchRows: jest.fn(),
  getOpenVisitsByPatient: jest.fn(),
  getVisitSummary: jest.fn(),
  getVisitLocationUUID: jest.fn(),
  createAdtEncounter: jest.fn(),
  endVisitAndCreateAdtEncounter: jest.fn(),
  getVisitTypes: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useUserPrivilege: jest.fn(),
  useNotification: () => ({ addNotification: jest.fn() }),
  useActivePractitioner: () => ({ practitioner: { uuid: 'pr-1' } }),
}));
jest.mock('../../services/loginLocation', () => ({
  readLoginLocationUuid: () => 'login-1',
}));

const mockSummary = getVisitSummary as unknown as jest.Mock<Promise<unknown>>;

beforeEach(() => {
  arrangeAdmit();
  // A patient discharged from an open visit: `dischargeDetails` is present and there is no bed.
  mockSummary.mockResolvedValue(
    visitSummaryFixture({
      admissionDetails: ipdDetailsFixture('a1'),
      dischargeDetails: ipdDetailsFixture('d1'),
    }),
  );
});

describe('PatientBedContext: a discharged patient without a bed (Undo Discharge option A)', () => {
  it('BM-UNDO-02, BM-DISCH-07: Admit is offered for a patient with discharge details, an open visit and no bed, and the page stays on the patient route', async () => {
    const probe = renderBedPage(patientUrl('P4', SCOPE));

    await userEvent.click(await bed(/Bed G7/));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Admit' })).toBeEnabled(),
    );
    expect(probe.url).toContain('/patient/P4');
  });
});
