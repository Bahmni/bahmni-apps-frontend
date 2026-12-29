import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  encounterConfigFixture,
  ipdDetailsFixture,
  visitSummaryFixture,
} from '../../../domain/__tests__/admitFixtures';
import { useAdmitFlow } from '../../../hooks/useAdmitFlow';
import {
  admitButton,
  arrange,
  arrangeDefaults,
  dialogAdmit,
  failedRequest,
  mockAssign,
  mockBed,
  mockConcept,
  mockCreate,
  mockEncounterConfig,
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

describe('AdtActions: the click', () => {
  it('BM-ADMIT-08: clicking Admit opens the Admit Summary with the patient from the demographics and the destination of the selected bed', async () => {
    renderRow();

    await userEvent.click(admitButton());

    const dialog = await screen.findByRole('dialog', { name: 'Admit Summary' });
    const row = (label: string) =>
      within(dialog).getByText(label).nextElementSibling;
    expect(row('Patient Name:')).toHaveTextContent('ZZ SpikeOne');
    expect(row('Patient ID:')).toHaveTextContent('ABC200002');
    expect(row('Admit To:')).toHaveTextContent(
      'General Ward, General Ward Room-1, #G4',
    );
  });

  it.each([
    [
      'a discharged visit',
      {
        admissionDetails: ipdDetailsFixture('a'),
        dischargeDetails: ipdDetailsFixture('d'),
      },
      'This patient was discharged in the current visit. A new admission will be recorded.',
    ],
    [
      'an admission without a bed',
      { admissionDetails: ipdDetailsFixture('a') },
      'This patient is already admitted in this visit without a bed. A new admission will be recorded.',
    ],
  ])(
    'DEF-ADMIT-20, DEF-ADMIT-23, BM-ADMIT-12, BM-ADMIT-56: %s shows its note in the Admit Summary and Admit still works',
    async (_label, details, note) => {
      arrange({
        visit: {
          isSuccess: true,
          isError: false,
          data: visitSummaryFixture(details),
        },
      });
      renderRow();

      await userEvent.click(admitButton());

      expect(await screen.findByText(note)).toBeInTheDocument();
      await userEvent.click(await dialogAdmit());
      await waitFor(() => expect(mockAssign).toHaveBeenCalledTimes(1));
      expect(mockCreate).toHaveBeenCalledTimes(1);
    },
  );

  it('BM-ADMIT-40: while the chain runs the toolbar Admit is busy and disabled, Cancel is disabled and the Admit Summary stays open on Escape', async () => {
    mockAssign.mockReturnValue(new Promise(() => undefined));
    renderRow();
    await userEvent.click(admitButton());
    await userEvent.click(await dialogAdmit());

    await waitFor(() => expect(mockAssign).toHaveBeenCalled());
    const dialogPrimary = within(
      screen.getByRole('dialog', { name: 'Admit Summary' }),
    ).getByRole('button', { name: /Admit/ });
    expect(dialogPrimary).toBeDisabled();
    expect(dialogPrimary.parentElement).toHaveAttribute('aria-busy', 'true');
    const toolbar = document.getElementById('adt-admit-button');
    expect(toolbar).toHaveAttribute('aria-busy', 'true');
    expect(toolbar).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(
      screen.getByRole('dialog', { name: 'Admit Summary' }),
    ).toBeInTheDocument();
  });

  it('BM-ADMIT-52, BM-ADMIT-10, BM-ADMIT-39: a note typed before a successful admit is sent as the one ADT notes observation, the dialog closes, Admit is usable again and the note is gone when the dialog is opened again', async () => {
    renderRow();
    await userEvent.click(admitButton());
    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Adt Notes' }),
      'Needs isolation',
    );
    await userEvent.click(await dialogAdmit());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        observations: [
          expect.objectContaining({
            value: 'Needs isolation',
            groupMembers: [],
          }),
        ],
      }),
    );
    expect(admitButton()).toBeEnabled();

    await userEvent.click(admitButton());

    expect(
      await screen.findByRole('textbox', { name: 'Adt Notes' }),
    ).toHaveValue('');
  });

  it('BM-ADMIT-29, BM-ADMIT-39: when the encounter cannot be created the Admit Summary stays open with its buttons enabled so the clerk can retry or cancel', async () => {
    mockCreate.mockRejectedValue(failedRequest(500));
    renderRow();
    await userEvent.click(admitButton());
    await userEvent.click(await dialogAdmit());

    await waitFor(() =>
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error' }),
      ),
    );
    const dialog = screen.getByRole('dialog', { name: 'Admit Summary' });
    await waitFor(() =>
      expect(
        within(dialog).getByRole('button', { name: 'Admit' }),
      ).toBeEnabled(),
    );
    expect(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    ).toBeEnabled();
    expect(document.getElementById('adt-admit-button')).toBeEnabled();
    expect(mockAssign).not.toHaveBeenCalled();
  });

  it('DEF-ADMIT-29, BM-ADMIT-07 (guard): a programmatic click with no selected bed raises "Please select a bed to admit patient" and opens nothing', async () => {
    arrange({ selected: null });
    const { result } = renderHook(() => useAdmitFlow('p1'), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={new QueryClient()}>
          {children}
        </QueryClientProvider>
      ),
    });

    await act(async () => {
      await result.current.onAdmitClick();
    });

    expect(mockAddNotification).toHaveBeenCalledWith({
      type: 'error',
      title: 'Admission error',
      message: 'Please select a bed to admit patient',
    });
    expect(result.current.state).toEqual({ step: 'idle' });
  });

  it('R-22, BM-ADMIT-25: while the notes concept is being read the Admit Summary shows no notes field yet; a concept that is not found shows "ADT notes are unavailable." and Admit still works', async () => {
    mockConcept.mockReturnValueOnce(new Promise(() => undefined));
    const first = renderRow();
    await userEvent.click(admitButton());
    await screen.findByRole('dialog', { name: 'Admit Summary' });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText('ADT notes are unavailable.')).toBeNull();
    first.unmount();

    mockConcept.mockResolvedValue(null);
    renderRow();
    await userEvent.click(admitButton());
    expect(await screen.findByRole('status')).toHaveTextContent(
      'ADT notes are unavailable.',
    );
    await userEvent.click(await dialogAdmit());
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ observations: [] }),
    );
  });

  it('BM-ADMIT-25: a notes concept lookup that fails shows "ADT notes are unavailable." and Admit still works without an observation', async () => {
    mockConcept.mockRejectedValue(new Error('offline'));
    renderRow();
    await userEvent.click(admitButton());

    expect(await screen.findByRole('status')).toHaveTextContent(
      'ADT notes are unavailable.',
    );
    await userEvent.click(await dialogAdmit());
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ observations: [] }),
    );
  });

  it('BM-ADMIT-38: a second click made while the first still waits for the encounter configuration is ignored', async () => {
    let resolveConfig: (value: unknown) => void = () => undefined;
    mockEncounterConfig.mockReturnValue(
      new Promise((resolve) => {
        resolveConfig = resolve;
      }),
    );
    arrange({ config: {} });
    renderRow();

    await userEvent.click(admitButton());
    await userEvent.click(admitButton());
    await act(async () => resolveConfig(encounterConfigFixture()));

    await waitFor(() => expect(mockAddNotification).toHaveBeenCalledTimes(1));
    await act(async () => undefined);
    expect(mockAddNotification).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['none', {}, 'Please configure a default visit type'],
    [
      'one the server does not know',
      { defaultVisitType: 'Foo' },
      'Please configure a valid default visit type',
    ],
  ])(
    'DEF-ADMIT-12, BM-ADMIT-22: with %s as default visit type the click raises the configuration error and opens no dialog and sends no request',
    async (_label, config, message) => {
      arrange({ config });
      renderRow();

      await userEvent.click(admitButton());

      await waitFor(() =>
        expect(mockAddNotification).toHaveBeenCalledWith({
          type: 'error',
          title: 'Admission error',
          message,
        }),
      );
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(mockBed).not.toHaveBeenCalled();
    },
  );

  it('FR-ADMIT-028, BM-ADMIT-24: a config without a dashboard object does not throw and the Admit Summary has no notes field', async () => {
    arrange({ config: { defaultVisitType: 'IPD' } });
    renderRow();

    await userEvent.click(admitButton());

    expect(
      await screen.findByRole('dialog', { name: 'Admit Summary' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(mockConcept).not.toHaveBeenCalled();
  });

  it('FR-ADMIT-008: when the encounter configuration cannot be read the click raises the generic error instead of a false configuration error, and opens nothing', async () => {
    mockEncounterConfig.mockRejectedValue(new Error('offline'));
    renderRow();

    await userEvent.click(admitButton());

    await waitFor(() =>
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          message: 'Admission could not be completed. Please try again.',
        }),
      ),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
