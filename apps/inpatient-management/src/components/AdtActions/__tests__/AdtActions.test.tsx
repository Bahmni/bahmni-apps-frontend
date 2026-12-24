import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  admitButton,
  arrange,
  arrangeDefaults,
  mockLayoutContext,
  mockVisitList,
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

  it('BM-DISCH-01: with the patient own bed selected Discharge is enabled and Admit and Transfer are disabled', () => {
    arrange({
      patientBed: {
        isSuccess: true,
        data: {
          bedId: 8,
          bedNumber: 'G4',
          wardUuid: 'w1',
          wardName: 'General Ward',
          roomName: 'General Ward Room-1',
        },
      },
    });
    renderRow();

    expect(screen.getByRole('button', { name: 'Discharge' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Transfer' })).toBeDisabled();
    expect(admitButton()).toBeDisabled();
  });

  it('FR-ADMIT-003: a patient route without a patient in it renders nothing', () => {
    mockLayoutContext.mockReturnValue({ mode: 'patient', patientUuid: null });
    renderRow();

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('BM-XFER-23, BM-DISCH-14: closing a dialog returns focus to the toolbar button', async () => {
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
    const first = renderRow();
    const transfer = screen.getByRole('button', { name: 'Transfer' });

    await userEvent.click(transfer);
    await screen.findByRole('dialog', { name: 'Patient Movement' });
    expect(screen.getByRole('textbox', { name: 'Adt Notes' })).toHaveFocus();
    // T-12: an open dialog leaves the row derived as T-09 (Transfer enabled, Discharge disabled); the
    // Carbon modal makes the background inert, so the row is read by its test ids.
    expect(screen.getByTestId('adt-transfer-button-test-id')).toBeEnabled();
    expect(screen.getByTestId('adt-discharge-button-test-id')).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Patient Movement' }),
      ).toBeNull(),
    );
    expect(transfer).toHaveFocus();
    first.unmount();

    arrange({
      patientBed: {
        isSuccess: true,
        data: {
          bedId: 8,
          bedNumber: 'G4',
          wardUuid: 'w1',
          wardName: 'General Ward',
          roomName: 'General Ward Room-1',
        },
      },
    });
    renderRow();
    const discharge = screen.getByRole('button', { name: 'Discharge' });
    await userEvent.click(discharge);
    await screen.findByRole('dialog', { name: 'Discharge Summary' });
    expect(screen.getByRole('textbox', { name: 'Adt Notes' })).toHaveFocus();
    // T-12: an open dialog leaves the row derived as T-10 (Discharge enabled, Transfer disabled).
    expect(screen.getByTestId('adt-discharge-button-test-id')).toBeEnabled();
    expect(screen.getByTestId('adt-transfer-button-test-id')).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Discharge Summary' }),
      ).toBeNull(),
    );
    expect(discharge).toHaveFocus();
  });

  it('BM-DISCH-13, DEF-DISCH-10: the click shows a live "Checking visit" status and disables the button while the check runs', async () => {
    arrange({
      patientBed: {
        isSuccess: true,
        data: {
          bedId: 8,
          bedNumber: 'G4',
          wardUuid: 'w1',
          wardName: 'General Ward',
          roomName: 'General Ward Room-1',
        },
      },
    });
    let release: () => void = () => undefined;
    mockVisitList.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () =>
            resolve([
              {
                uuid: 'v1',
                startDatetime: '2026-01-01',
                stopDatetime: null,
                visitType: { name: 'IPD', display: 'IPD' },
                location: { uuid: 'vloc' },
              },
            ]);
        }),
    );
    renderRow();
    const discharge = screen.getByRole('button', { name: 'Discharge' });

    await userEvent.click(discharge);

    const checking = await screen.findByText('Checking visit');
    // The line is an <output>, which exposes the live status role without an explicit role attribute.
    expect(screen.getByRole('status')).toBe(checking);
    await waitFor(() => expect(discharge).toBeDisabled());
    // T-11/FR-DISCH-011: the shared pending key disables the rest of the row during the check.
    expect(screen.getByTestId('adt-admit-button-test-id')).toBeDisabled();
    expect(screen.getByTestId('adt-transfer-button-test-id')).toBeDisabled();
    await act(async () => {
      release();
      await Promise.resolve();
    });
  });

  it('BM-XFER-02, DEF-XFER-09: with a patient bed but no different bed selected, Transfer is disabled and its reason is visible', () => {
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
      selected: null,
    });
    renderRow();

    const transfer = screen.getByRole('button', { name: 'Transfer' });
    expect(transfer).toBeDisabled();
    expect(transfer).toHaveAccessibleDescription(
      'Please select a bed to transfer the patient',
    );
  });

  it('BM-DISCH-03, DEF-DISCH-02: after "no active visit" the Discharge button re-enables', async () => {
    arrange({
      patientBed: {
        isSuccess: true,
        data: {
          bedId: 8,
          bedNumber: 'G4',
          wardUuid: 'w1',
          wardName: 'General Ward',
          roomName: 'General Ward Room-1',
        },
      },
    });
    mockVisitList.mockResolvedValue([]);
    renderRow();
    const discharge = screen.getByRole('button', { name: 'Discharge' });

    await userEvent.click(discharge);

    await waitFor(() => expect(discharge).toBeEnabled());
  });

  it('BM-ADMIT-03: without Assign Beds the row is not rendered at all', () => {
    arrange({ privileges: ['Edit Encounters'] });
    renderRow();

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('BM-XFER-22, BM-DISCH-17, DEF-XFER-08: with only Assign Beds the row is visible and all three actions are disabled, explained once by the privilege text', () => {
    arrange({
      privileges: ['Assign Beds'],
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
    renderRow();

    expect(admitButton()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Transfer' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Discharge' })).toBeDisabled();
    expect(admitButton()).toHaveAccessibleDescription(
      'You do not have all the privileges required to assign beds.',
    );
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
