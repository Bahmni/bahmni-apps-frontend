import { assignBed, getBedById } from '@bahmni/services';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toBedResponse } from '../../../domain/__tests__/apiFixtures';
import { setTestLanguage } from '../../../pages/__tests__/bedPageFixtures';
import {
  P2,
  SCOPE,
  bed,
  bedDetails,
  mockBedDetails,
  mockPatientBed,
  patientUrl,
} from '../../../pages/__tests__/bedPageServices';
import { renderBedPage } from '../../../pages/__tests__/renderBedPage';
import { arrangeAdmit, config, mockCreate } from './admitPageFixtures';

const mockAddNotification = jest.fn();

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
  useNotification: () => ({ addNotification: mockAddNotification }),
  useActivePractitioner: () => ({ practitioner: { uuid: 'pr-1' } }),
}));
jest.mock('../../../services/loginLocation', () => ({
  readLoginLocationUuid: () => 'login-1',
}));

const mockAssign = assignBed as jest.Mock;

beforeEach(arrangeAdmit);
afterEach(async () => {
  jest.clearAllMocks();
  await setTestLanguage('en');
});

const toolbarAdmit = () => screen.getByRole('button', { name: 'Admit' });

const admitInSummary = async () => {
  await userEvent.click(await bed(/Bed G7/));
  await userEvent.click(await waitForEnabled(toolbarAdmit));
  const dialog = await screen.findByRole('dialog', { name: 'Admit Summary' });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Admit' }));
};

const waitForEnabled = async (get: () => HTMLElement) => {
  await waitFor(() => expect(get()).toBeEnabled());
  return get();
};

describe('AdtActions wiring: an admission on the patient route', () => {
  it.each([
    ['absent', undefined],
    ['the shipped "#"', '#'],
    [
      'an adt-style template',
      '#/patient/{{patientUuid}}/visit/{{visitUuid}}/encounter/{{encounterUuid}}/bed',
    ],
  ])(
    'DEF-ADMIT-06, DEF-ADMIT-11, BM-ADMIT-41, BM-ADMIT-42, BM-ADMIT-43, BM-LINK-25, BM-LINK-26, BM-LINK-30: with onAdmissionForwardTo %s the user stays on the patient route with ward and room, the patient now has a bed (Admit disabled, Discharge enabled) and the occupancy refetches',
    async (_label, forwardTo) => {
      const probe = renderBedPage(patientUrl('P4', SCOPE), {
        config: config(forwardTo),
      });
      await screen.findByRole('button', { name: /Bed G7/ });
      await waitFor(() => expect(mockPatientBed).toHaveBeenCalled());
      const totals = await screen.findByTestId('ward-totals-test-id');
      await waitFor(() => expect(totals).toHaveTextContent(/2\s*Occupied/));
      const room = within(
        await screen.findByTestId('room-selector-test-id'),
      ).getByRole('button', { name: /Room-1/ });
      await waitFor(() => expect(room).toHaveAccessibleName(/3 available/));

      await admitInSummary();

      await waitFor(() => expect(toolbarAdmit()).toBeDisabled());
      expect(screen.getByRole('button', { name: 'Discharge' })).toBeEnabled();
      // The selection is cleared after the chain settles, so the URL loses `bed` a moment after Admit is disabled.
      await waitFor(() => expect(probe.url).toBe(patientUrl('P4', SCOPE)));
      // The ward totals are read again: one more bed is occupied (replaces the legacy hand-made counters).
      await waitFor(() => expect(totals).toHaveTextContent(/3\s*Occupied/));
      await waitFor(() => expect(room).toHaveAccessibleName(/2 available/));
      expect(screen.queryByRole('dialog')).toBeNull();
      // R-23: focus never falls back to the page body once Admit has become disabled.
      expect(document.activeElement).not.toBe(document.body);
      probe.unmount();
    },
  );

  it('BM-ADMIT-26, BM-ADMIT-53: with a stale grid the confirm is refused when the fresh read shows a patient on the bed: the dialog closes, nothing is created, the selection is cleared and the user stays on the patient route with ward and room', async () => {
    const probe = renderBedPage(patientUrl('P4', SCOPE), {
      config: config('#'),
    });
    await screen.findByRole('button', { name: /Bed G7/ });
    mockBedDetails.mockImplementation((bedId: number) =>
      Promise.resolve(
        toBedResponse(bedDetails(bedId, { patients: [{ ...P2 }] })),
      ),
    );

    await admitInSummary();

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // A taken bed, not a success: an error was raised and no encounter was created.
    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error' }),
    );
    expect(mockCreate).not.toHaveBeenCalled();
    await waitFor(() => expect(probe.url).toBe(patientUrl('P4', SCOPE)));
    // Nothing stays disabled: selecting a bed again enables Admit.
    await userEvent.click(await bed(/Bed G9/));
    await waitFor(() => expect(toolbarAdmit()).toBeEnabled());
    probe.unmount();
  });

  it('BM-ADMIT-63, FR-ADMIT-038: the Admit Summary keeps the bed it was opened for when the selection moves, and the admission uses that bed', async () => {
    const probe = renderBedPage(patientUrl('P4', SCOPE), {
      config: config('#'),
    });
    await userEvent.click(await bed(/Bed G7/));
    await userEvent.click(await waitForEnabled(toolbarAdmit));
    const dialog = await screen.findByRole('dialog', { name: 'Admit Summary' });
    expect(dialog).toHaveTextContent('#G7');

    await act(async () => {
      await probe.navigate(patientUrl('P4', `${SCOPE}&bed=9`));
    });
    expect(
      await screen.findByRole('button', { name: /Bed G9/ }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(dialog).toHaveTextContent('#G7');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Admit' }),
    );

    await waitFor(() => expect(mockAssign).toHaveBeenCalledTimes(1));
    expect(mockAssign).toHaveBeenCalledWith({
      bedId: 7,
      patientUuid: 'P4',
      encounterUuid: 'e1',
    });
    expect(getBedById).toHaveBeenCalledWith(7);
    probe.unmount();
  });

  it('BM-ADMIT-33: a pending assignment is dropped when another patient is opened, and nothing is persisted', async () => {
    mockAssign.mockRejectedValueOnce(
      Object.assign(new Error('forbidden'), {
        cause: Object.assign(new Error('x'), {
          isAxiosError: true,
          response: { status: 403 },
        }),
      }),
    );
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    const probe = renderBedPage(patientUrl('P4', SCOPE), {
      config: config('#'),
    });
    await admitInSummary();
    expect(
      await screen.findByText(
        'The admission was recorded, but bed G7 could not be assigned.',
      ),
    ).toBeInTheDocument();

    await act(async () => {
      await probe.navigate(patientUrl('P5', SCOPE));
    });

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull(),
    );
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
    probe.unmount();
  });
});
