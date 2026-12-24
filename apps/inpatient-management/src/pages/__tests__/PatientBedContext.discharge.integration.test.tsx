import { createDischargeEncounter, getVisitTypes } from '@bahmni/services';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { arrangeAdmit } from '../../components/AdtActions/__tests__/admitPageFixtures';
import { encounterConfigFixture } from '../../domain/__tests__/admitFixtures';
import { patientUrl, SCOPE } from './bedPageServices';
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
  createDischargeEncounter: jest.fn(),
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

const mockDischarge = createDischargeEncounter as unknown as jest.Mock;

beforeEach(() => {
  arrangeAdmit();
  (getVisitTypes as unknown as jest.Mock).mockResolvedValue(
    encounterConfigFixture({
      encounterTypes: {
        ADMISSION: 'admission-uuid',
        TRANSFER: 'TRANSFER',
        DISCHARGE: 'DISCHARGE',
      },
    }),
  );
  mockDischarge.mockResolvedValue({
    encounterUuid: 'de1',
    visitUuid: 'v1',
    patientUuid: 'P2',
  });
});

const forwardValues = [
  '#',
  '',
  'https://example.test/x',
  '#/patient/{{patientUuid}}',
];

describe('PatientBedContext: a discharge on the patient route', () => {
  it.each(forwardValues)(
    'BM-DISCH-15, DEF-DISCH-07: with onDischargeForwardTo "%s" the route never changes and the value is never interpreted',
    async (value) => {
      const probe = renderBedPage(patientUrl('P2', SCOPE), {
        config: {
          dashboard: { conceptName: 'Adt Notes' },
          defaultVisitType: 'IPD',
          onDischargeForwardTo: value,
        },
      });
      await userEvent.click(
        await waitFor(() => screen.getByRole('button', { name: 'Discharge' })),
      );
      const dialog = await screen.findByRole('dialog', {
        name: 'Discharge Summary',
      });
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Discharge' }),
      );

      await waitFor(() =>
        expect(
          screen.queryByRole('dialog', { name: 'Discharge Summary' }),
        ).toBeNull(),
      );
      expect(probe.url).toContain('/patient/P2');
      expect(probe.url).not.toContain('example.test');
    },
  );

  it('BM-DISCH-06, BM-DISCH-15, DEF-DISCH-07, BM-LINK-28: the visit check opens Discharge From, confirming posts the discharge, closes the dialog and leaves the route unchanged', async () => {
    const probe = renderBedPage(patientUrl('P2', SCOPE));

    const discharge = await waitFor(() =>
      screen.getByRole('button', { name: 'Discharge' }),
    );
    await userEvent.click(discharge);
    const dialog = await screen.findByRole('dialog', {
      name: 'Discharge Summary',
    });
    expect(
      within(dialog).getByText('General Ward, Room-1, #G8'),
    ).toBeInTheDocument();
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Discharge' }),
    );

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Discharge Summary' }),
      ).toBeNull(),
    );
    expect(mockDischarge).toHaveBeenCalledWith(
      expect.objectContaining({
        patientUuid: 'P2',
        encounterTypeUuid: 'DISCHARGE',
      }),
    );
    expect(probe.url).toContain('/patient/P2');
    expect(probe.url).toContain('ward=W-GEN');
    expect(probe.url).toContain('room=Room-1');
  });
});
