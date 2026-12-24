import { assignBed, getVisitTypes } from '@bahmni/services';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { arrangeAdmit } from '../../components/AdtActions/__tests__/admitPageFixtures';
import { encounterConfigFixture } from '../../domain/__tests__/admitFixtures';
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

const mockAssign = assignBed as unknown as jest.Mock;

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
});

const forwardValues = [
  '#',
  '',
  'https://example.test/x',
  '#/patient/{{patientUuid}}',
];

describe('PatientBedContext: a transfer on the patient route', () => {
  it.each(forwardValues)(
    'BM-XFER-17, DEF-XFER-06: with onTransferForwardTo "%s" the route never changes and the value is never interpreted',
    async (value) => {
      const probe = renderBedPage(patientUrl('P2', SCOPE), {
        config: {
          dashboard: { conceptName: 'Adt Notes' },
          defaultVisitType: 'IPD',
          onTransferForwardTo: value,
        },
      });
      await userEvent.click(await bed(/Bed G7/));
      await userEvent.click(
        await screen.findByRole('button', { name: 'Transfer' }),
      );
      const dialog = await screen.findByRole('dialog', {
        name: 'Patient Movement',
      });
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Move' }),
      );

      await waitFor(() =>
        expect(
          screen.queryByRole('dialog', { name: 'Patient Movement' }),
        ).toBeNull(),
      );
      expect(probe.url).toContain('/patient/P2');
      expect(probe.url).not.toContain('example.test');
    },
  );

  it('BM-XFER-16, BM-XFER-17, DEF-XFER-06, BM-LINK-27: confirming Patient Movement assigns the target bed, closes the dialog and leaves the route and its parameters unchanged', async () => {
    const probe = renderBedPage(patientUrl('P2', SCOPE));

    await userEvent.click(await bed(/Bed G7/));
    const transfer = await waitFor(() =>
      screen.getByRole('button', { name: 'Transfer' }),
    );
    expect(transfer).toBeEnabled();
    await userEvent.click(transfer);
    const dialog = await screen.findByRole('dialog', {
      name: 'Patient Movement',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Move' }));

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Patient Movement' }),
      ).toBeNull(),
    );
    expect(mockAssign).toHaveBeenCalledWith({
      bedId: 7,
      patientUuid: 'P2',
      encounterUuid: 'e1',
    });
    expect(probe.url).toContain('/patient/P2');
  });
});
