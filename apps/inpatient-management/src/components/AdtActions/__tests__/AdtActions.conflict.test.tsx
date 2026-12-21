import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { visitSummaryFixture } from '../../../domain/__tests__/admitFixtures';
import {
  admitButton,
  arrange,
  arrangeDefaults,
  dialogAdmit,
  mockBed,
  mockCreate,
  mockEndVisit,
  renderRow,
} from './adtActionsFixtures';

const mockAddNotification = jest.fn();

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  searchConceptByName: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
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
jest.mock('../../../services/bed', () => ({
  getBedDetails: jest.fn(),
  assignBedToPatient: jest.fn(),
}));
jest.mock('../../../services/ward', () => ({
  getAdmissionLocationDetail: jest.fn(),
}));
jest.mock('../../../services/adtEncounter', () => ({
  createAdmissionEncounter: jest.fn(),
  endVisitAndCreateEncounter: jest.fn(),
}));
jest.mock('../../../services/encounterConfig', () => ({
  getEncounterConfig: jest.fn(),
}));

beforeEach(() => {
  jest.resetAllMocks();
  arrangeDefaults();
});

describe('AdtActions: the visit-type conflict and cancelling', () => {
  const arrangeConflict = () =>
    arrange({
      visit: {
        isSuccess: true,
        isError: false,
        data: visitSummaryFixture({ uuid: 'opd-visit', visitType: 'OPD' }),
      },
    });

  it('DEF-ADMIT-02, BM-ADMIT-13, BM-ADMIT-44: a conflict opens the Visit change dialog first with the focus on Yes, and nothing has been requested', async () => {
    arrangeConflict();
    renderRow();

    await userEvent.click(admitButton());

    expect(
      await screen.findByRole('dialog', { name: 'Visit change' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Admit Summary' })).toBeNull();
    expect(mockBed).not.toHaveBeenCalled();
    expect(mockEndVisit).not.toHaveBeenCalled();
    // BM-ADMIT-44: the dialog opens with the focus on "Yes".
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Yes' })).toHaveFocus(),
    );
  });

  it('BM-ADMIT-14, BM-ADMIT-15: Yes and Continue both lead to the Admit Summary; the confirmed Yes ends the OPD visit, Continue does not', async () => {
    arrangeConflict();
    const first = renderRow();

    await userEvent.click(admitButton());
    await userEvent.click(await screen.findByRole('button', { name: 'Yes' }));
    await userEvent.click(await dialogAdmit());
    await waitFor(() => expect(mockEndVisit).toHaveBeenCalledTimes(1));
    expect(mockCreate).not.toHaveBeenCalled();
    first.unmount();

    jest.clearAllMocks();
    arrangeDefaults();
    arrangeConflict();
    renderRow();
    await userEvent.click(admitButton());
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Continue with current Visit',
      }),
    );
    await userEvent.click(await dialogAdmit());
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    expect(mockEndVisit).not.toHaveBeenCalled();
  });

  it('BM-ADMIT-44: the focus stays inside an open dialog however often Tab is pressed', async () => {
    arrangeConflict();
    renderRow();
    await userEvent.click(admitButton());
    const dialog = await screen.findByRole('dialog', { name: 'Visit change' });
    const modal = dialog.closest('.cds--modal');

    for (let presses = 0; presses < 8; presses += 1) {
      await userEvent.tab();
      expect(modal).toContainElement(document.activeElement as HTMLElement);
    }
  });

  it('BM-ADMIT-16: closing the Visit change dialog cancels the admit, makes no request and returns focus to Admit', async () => {
    arrangeConflict();
    renderRow();

    await userEvent.click(admitButton());
    await userEvent.click(await screen.findByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mockBed).not.toHaveBeenCalled();
    await waitFor(() => expect(admitButton()).toHaveFocus());
  });

  it('BM-ADMIT-59, BM-ADMIT-52, BM-ADMIT-44: the Admit Summary opens with the focus on the notes; Cancel on it reached through Yes cancels everything, forgets the typed note, and the next click asks the visit question again', async () => {
    arrangeConflict();
    renderRow();

    await userEvent.click(admitButton());
    await userEvent.click(await screen.findByRole('button', { name: 'Yes' }));
    const notes = await screen.findByRole('textbox', { name: 'Adt Notes' });
    // BM-ADMIT-44: the Admit Summary opens with the focus on the notes.
    await waitFor(() => expect(notes).toHaveFocus());
    await userEvent.type(notes, 'Needs isolation');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mockBed).not.toHaveBeenCalled();
    await waitFor(() => expect(admitButton()).toHaveFocus());

    await userEvent.click(admitButton());
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Continue with current Visit',
      }),
    );
    expect(
      await screen.findByRole('textbox', { name: 'Adt Notes' }),
    ).toHaveValue('');
  });
});

describe('AdtActions: switches that skip the question', () => {
  const arrangeSwitch = (config: Record<string, unknown>) =>
    arrange({
      visit: {
        isSuccess: true,
        isError: false,
        data: visitSummaryFixture({ uuid: 'opd-visit', visitType: 'OPD' }),
      },
      config: { defaultVisitType: 'IPD', ...config },
    });
  const titles = () =>
    mockAddNotification.mock.calls.map(([n]) => (n as { title: string }).title);

  it.each([
    [
      'BM-ADMIT-17, BM-ADMIT-19: with hideStartNewVisitPopUp (auto-convert on or not) it converts silently',
      { hideStartNewVisitPopUp: true, enableAutoConvertToIPDVisit: true },
      ['Bed assigned'],
    ],
    [
      'DEF-ADMIT-03, BM-ADMIT-18: with enableAutoConvertToIPDVisit it converts and announces "Visit started" first',
      { enableAutoConvertToIPDVisit: true },
      ['Visit started', 'Bed assigned'],
    ],
  ])(
    '%s: the Admit Summary opens without the question and the confirmed admit ends the OPD visit',
    async (_label, switches, expected) => {
      arrangeSwitch(switches);
      renderRow();

      await userEvent.click(admitButton());
      expect(screen.queryByRole('dialog', { name: 'Visit change' })).toBeNull();
      await userEvent.click(await dialogAdmit());

      await waitFor(() => expect(mockEndVisit).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(titles()).toEqual(expected));
    },
  );
});
