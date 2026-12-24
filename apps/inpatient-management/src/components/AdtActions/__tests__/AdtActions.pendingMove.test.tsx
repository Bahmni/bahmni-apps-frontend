import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  admitButton,
  arrange,
  arrangeDefaults,
  failedRequest,
  mockAssign,
  renderRow,
} from './adtActionsFixtures';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  searchConceptByName: jest.fn(),
  getBedById: jest.fn(),
  assignBed: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
  createAdtEncounter: jest.fn(),
  endVisitAndCreateAdtEncounter: jest.fn(),
  getVisitTypes: jest.fn(),
  getOpenVisitsByPatient: jest.fn(),
  getBedsByPatient: jest.fn(),
  createDischargeEncounter: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useUserPrivilege: jest.fn(),
  useNotification: () => ({ addNotification: jest.fn() }),
  useActivePractitioner: () => ({ practitioner: { uuid: 'pr-1' } }),
}));
jest.mock('../../../hooks/useBedLayoutContext');
jest.mock('../../../hooks/useActiveVisit');
jest.mock('../../../hooks/usePatientBed');
jest.mock('../../../hooks/usePatientDemographics');
jest.mock('../../../hooks/useSelectedTargetBed');
jest.mock('../../../hooks/useVisitLocation');
jest.mock('../../../services/loginLocation', () => ({
  readLoginLocationUuid: () => 'loc-1',
}));
jest.mock('../../../providers/inpatientConfig', () => ({
  useInpatientConfig: jest.fn(),
}));

beforeEach(() => {
  jest.resetAllMocks();
  arrangeDefaults();
  arrange({
    patientBed: {
      isSuccess: true,
      data: {
        bedId: 6,
        bedNumber: 'G2',
        wardUuid: 'w1',
        wardName: 'General Ward',
        roomName: 'General Ward Room-1',
      },
    },
  });
});

const transferButton = () => screen.getByRole('button', { name: 'Transfer' });
const dischargeButton = () => screen.getByRole('button', { name: 'Discharge' });

describe('AdtActions: the pending move', () => {
  it('BM-XFER-16, T-11, FR-DISCH-011: a Retry that is still running disables Admit and Discharge and marks Transfer busy', async () => {
    mockAssign.mockRejectedValueOnce(failedRequest(403));
    renderRow();

    await userEvent.click(screen.getByRole('button', { name: 'Transfer' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Patient Movement',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Move' }));
    await screen.findByRole('button', { name: 'Retry bed move' });

    // The retry's assign never settles: the chain stays pending.
    mockAssign.mockImplementationOnce(() => new Promise(() => undefined));
    await userEvent.click(
      screen.getByRole('button', { name: 'Retry bed move' }),
    );

    await waitFor(() =>
      expect(screen.getByTestId('adt-transfer-button-test-id')).toHaveAttribute(
        'aria-busy',
        'true',
      ),
    );
    expect(screen.getByTestId('adt-admit-button-test-id')).toBeDisabled();
    expect(screen.getByTestId('adt-discharge-button-test-id')).toBeDisabled();
  });

  it('BM-XFER-29, FR-XFER-018: after a recorded transfer whose bed move failed the banner names both beds, Transfer and Discharge are disabled with the pending-move reason, and Admit follows its own rule', async () => {
    mockAssign.mockRejectedValueOnce(failedRequest(403));
    renderRow();

    await userEvent.click(transferButton());
    const dialog = await screen.findByRole('dialog', {
      name: 'Patient Movement',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Move' }));

    expect(
      await screen.findByText(
        'The transfer was recorded, but bed G4 could not be assigned. The patient is still in bed G2.',
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(transferButton()).toBeDisabled());
    expect(dischargeButton()).toBeDisabled();
    expect(transferButton()).toHaveAccessibleDescription(
      'Finish or dismiss the pending bed move first.',
    );
    expect(dischargeButton()).toHaveAccessibleDescription(
      'Finish or dismiss the pending bed move first.',
    );
    // Admit keeps its own rule: the patient still has a bed.
    expect(admitButton()).toBeDisabled();

    // Dismiss clears the pending move and the sibling states re-derive from the data.
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(transferButton()).toBeEnabled());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
