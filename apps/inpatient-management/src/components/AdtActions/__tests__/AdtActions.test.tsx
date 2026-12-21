import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  admitButton,
  arrange,
  arrangeDefaults,
  mockLayoutContext,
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
jest.mock('../../../hooks/loginLocation', () => ({
  readLoginLocationUuid: () => 'loc-1',
}));
jest.mock('../../../providers/inpatientConfig', () => ({
  useInpatientConfig: jest.fn(),
}));

beforeEach(() => {
  jest.resetAllMocks();
  arrangeDefaults();
});

describe('AdtActions: what the row shows', () => {
  it('BM-ADMIT-01: with every write privilege, a loaded patient without a bed, a selected bed and a settled visit, Admit is enabled', () => {
    renderRow();

    expect(admitButton()).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Transfer' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Discharge' })).toBeDisabled();
  });

  it('BM-ADMIT-02: on the bed route the row is not rendered', () => {
    arrange({ mode: 'bed' });
    renderRow();

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('FR-ADMIT-003: a patient route without a patient in it renders nothing', () => {
    mockLayoutContext.mockReturnValue({ mode: 'patient', patientUuid: null });
    renderRow();

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('BM-ADMIT-03: without Assign Beds the row is not rendered at all', () => {
    arrange({ privileges: ['Edit Encounters'] });
    renderRow();

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('DEF-ADMIT-09, BM-ADMIT-04, BM-ADMIT-60: Assign Beds alone shows a disabled Admit explained by the privileges text, even with no bed selected', () => {
    arrange({ privileges: ['Assign Beds'], selected: null });
    renderRow();

    expect(admitButton()).toBeDisabled();
    expect(admitButton()).toHaveAccessibleDescription(
      'You do not have all the privileges required to assign beds.',
    );
  });

  it('BM-ADMIT-05: a patient who already has a bed cannot be admitted', () => {
    arrange({ patientBed: { isSuccess: true, data: { bedId: 2 } } });
    renderRow();

    expect(admitButton()).toBeDisabled();
  });

  it('DEF-ADMIT-29, BM-ADMIT-07: with no selected bed Admit is disabled and "Please select a bed to admit patient" is its accessible description', () => {
    arrange({ selected: null });
    renderRow();

    expect(admitButton()).toBeDisabled();
    expect(admitButton()).toHaveAccessibleDescription(
      'Please select a bed to admit patient',
    );
    expect(screen.getByRole('button', { name: 'Transfer' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Discharge' })).toBeDisabled();
  });

  it('DEF-ADMIT-07, BM-ADMIT-06, DEF-ADMIT-24, BM-ADMIT-50: a pending visit check keeps Admit disabled; a failed one (also a failing visit summary) keeps it disabled with "Could not check the patient\'s current visit." and a Retry that refetches the visit', async () => {
    arrange({ visit: { isSuccess: false, isError: false } });
    const pending = renderRow();
    expect(admitButton()).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    pending.unmount();

    const refetch = jest.fn();
    arrange({ visit: { isSuccess: false, isError: true, refetch } });
    const { rerenderRow } = renderRow();

    expect(admitButton()).toBeDisabled();
    expect(
      screen.getByText("Could not check the patient's current visit."),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalledTimes(1);

    // The mocked visit hook does not re-render by itself: the real query does once the refetch succeeds.
    arrange({ visit: { isSuccess: true, isError: false } });
    rerenderRow();

    expect(admitButton()).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });
});
