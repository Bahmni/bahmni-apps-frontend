import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { admitBedResponse } from '../../../domain/__tests__/admitFixtures';
import {
  SELECTED,
  admitButton,
  arrangeDefaults,
  dialogAdmit,
  failedRequest,
  layoutOf,
  mockAssign,
  mockBed,
  mockCreate,
  mockLayout,
  mockSelected,
  renderRow,
} from './adtActionsFixtures';

const mockAddNotification = jest.fn();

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
  useNotification: () => ({ addNotification: mockAddNotification }),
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
});

describe('AdtActions: a failed assignment', () => {
  const failAssignment = async () => {
    mockAssign.mockRejectedValueOnce(
      Object.assign(new Error('forbidden'), {
        cause: Object.assign(new Error('x'), {
          isAxiosError: true,
          response: { status: 403 },
        }),
      }),
    );
    await userEvent.click(admitButton());
    await userEvent.click(await dialogAdmit());
  };

  it('DEF-ADMIT-01, BM-ADMIT-39, BM-ADMIT-61, BM-ADMIT-30: the banner appears, Admit is locked with its own reason although another bed is selected, and Dismiss unlocks it', async () => {
    renderRow();

    await failAssignment();

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent(
      'The admission was recorded, but bed G4 could not be assigned.',
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(admitButton()).toBeDisabled();
    expect(admitButton()).toHaveAccessibleDescription(
      'Finish or dismiss the pending bed assignment before admitting again.',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(admitButton()).toBeEnabled();
  });

  it('BM-ADMIT-31, FR-ADMIT-037: with no bed selected Retry tries the saved bed again with the saved encounter', async () => {
    const { rerenderRow } = renderRow();
    await failAssignment();
    await screen.findByRole('alert');
    mockSelected.mockReturnValue({
      selectedBed: null,
      clearSelectedBed: jest.fn(),
    });
    rerenderRow();

    await userEvent.click(
      screen.getByRole('button', { name: 'Retry bed assignment' }),
    );

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    // BM-ADMIT-61: the lock ends with the pending assignment.
    expect(admitButton()).not.toHaveAccessibleDescription(
      /pending bed assignment/,
    );
    expect(mockAssign).toHaveBeenLastCalledWith({
      bedId: 8,
      patientUuid: 'p1',
      encounterUuid: 'e1',
    });
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('BM-ADMIT-32: when Retry finds the bed taken the refusal is shown and the banner stays so another bed can be chosen', async () => {
    renderRow();
    await failAssignment();
    await screen.findByRole('alert');
    mockBed.mockResolvedValue(
      admitBedResponse({ patients: [{ uuid: 'p2', identifier: 'IQ9' }] }),
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Retry bed assignment' }),
    );

    await waitFor(() =>
      expect(mockAddNotification).toHaveBeenLastCalledWith(
        expect.objectContaining({
          message:
            'Please select an available bed. This bed is already assigned to IQ9 ',
        }),
      ),
    );
    expect(screen.getByRole('alert')).toHaveTextContent('bed G4');
  });

  it('BM-ADMIT-62: after a Retry for a newly chosen bed that fails again the banner names that bed', async () => {
    const { rerenderRow } = renderRow();
    await failAssignment();
    await screen.findByRole('alert');
    mockSelected.mockReturnValue({
      selectedBed: { ...SELECTED, bedId: 9, bedNumber: 'G6' },
      clearSelectedBed: () => undefined,
    });
    mockBed.mockResolvedValue(admitBedResponse({ bedId: 9, bedNumber: 'G6' }));
    mockLayout.mockResolvedValue(layoutOf(9));
    mockAssign.mockRejectedValue(failedRequest(403));
    rerenderRow();

    await userEvent.click(
      screen.getByRole('button', { name: 'Retry bed assignment' }),
    );

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('bed G6'),
    );
  });
});
