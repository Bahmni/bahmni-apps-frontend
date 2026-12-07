import {
  dispatchAuditEvent,
  dispatchEocUnlocked,
  searchFHIRConcepts,
  updateProgramState,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useNotification } from '../../notification';
import { ProgramAction } from '../model';
import ReopenEpisodeOfCareModal from '../ReopenEpisodeOfCareModal';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  dispatchAuditEvent: jest.fn(),
  dispatchEocUnlocked: jest.fn(),
  searchFHIRConcepts: jest.fn(),
  updateProgramState: jest.fn(),
}));
jest.mock('../../notification');
jest.mock('../../hooks/usePatientUUID', () => ({
  usePatientUUID: () => 'patient-uuid',
}));

const action: ProgramAction = {
  type: 'reopen',
  label: 'PROGRAM_ACTION_REOPEN_EOC',
  stateConceptUuid: 'completed-concept-uuid',
  requiredPrivileges: ['app:eoc:reopen'],
  metadata: { reasonConceptSetUuid: 'reopen-reason-set-uuid' },
};
const valueSet = {
  resourceType: 'ValueSet',
  status: 'active',
  expansion: {
    timestamp: '2026-01-01',
    contains: [
      { code: 'reason-1-uuid', display: 'Reopen reason 1' },
      { code: 'reason-2-uuid', display: 'Reopen reason 2' },
    ],
  },
};

const mockAddNotification = jest.fn();
const onClose = jest.fn();
const onSuccess = jest.fn();

type User = ReturnType<typeof userEvent.setup>;

const renderModal = (
  queryClient = new QueryClient(),
  dateCompleted: string | null = '2026-11-17T07:36:31.847+0530',
) =>
  render(
    <QueryClientProvider client={queryClient}>
      <ReopenEpisodeOfCareModal
        programUuid="program-uuid"
        stateUuid="completed-state-uuid"
        dateCompleted={dateCompleted}
        action={action}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </QueryClientProvider>,
  );

const chooseReason = async (user: User, name: string) => {
  await user.click(await screen.findByRole('combobox'));
  await user.click(await screen.findByText(name));
};

const clickReopen = (user: User) =>
  user.click(screen.getByText('PROGRAM_REOPEN_EOC_SUBMIT'));

describe('ReopenEpisodeOfCareModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useNotification as jest.Mock).mockReturnValue({
      addNotification: mockAddNotification,
    });
    (searchFHIRConcepts as jest.Mock).mockResolvedValue(valueSet);
    (updateProgramState as jest.Mock).mockResolvedValue('');
  });

  it('should offer the members of the configured reopen reasons concept set', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(await screen.findByRole('combobox'));

    expect(searchFHIRConcepts).toHaveBeenCalledWith('reopen-reason-set-uuid');
    expect(await screen.findByText('Reopen reason 1')).toBeInTheDocument();
    expect(screen.getByText('Reopen reason 2')).toBeInTheDocument();
  });

  it('should show the reopen heading and a non-destructive dialog', async () => {
    renderModal();
    await screen.findByRole('combobox');

    expect(
      screen.getByText('PROGRAM_REOPEN_EOC_MODAL_HEADING'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('reopen-eoc-warning-test-id')).toBeNull();
  });

  it('should block the reopen and ask for a reason when none is chosen', async () => {
    const user = userEvent.setup();
    renderModal();
    await screen.findByRole('combobox');

    await clickReopen(user);

    expect(
      await screen.findByText('ACTION_MODAL_REASON_REQUIRED'),
    ).toBeVisible();
    expect(updateProgramState).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('should move the program to the Completed state with the selected reason as the transition reason', async () => {
    const user = userEvent.setup();
    renderModal();
    await chooseReason(user, 'Reopen reason 2');

    await clickReopen(user);

    await waitFor(() =>
      expect(updateProgramState).toHaveBeenCalledWith(
        'program-uuid',
        'completed-state-uuid',
        undefined,
        '2026-11-17T07:36:31.847+0530',
        'reason-2-uuid',
      ),
    );
    expect(onSuccess).toHaveBeenCalled();
    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success' }),
    );
  });

  it('should start the reopened state when the program was closed', async () => {
    const user = userEvent.setup();
    renderModal(new QueryClient(), '2026-11-23T13:09:10.000+0530');
    await chooseReason(user, 'Reopen reason 1');

    await clickReopen(user);

    await waitFor(() =>
      expect(updateProgramState).toHaveBeenCalledWith(
        'program-uuid',
        'completed-state-uuid',
        undefined,
        '2026-11-23T13:09:10.000+0530',
        'reason-1-uuid',
      ),
    );
  });

  it('should send no start date for a program that is still open', async () => {
    const user = userEvent.setup();
    renderModal(new QueryClient(), null);
    await chooseReason(user, 'Reopen reason 1');

    await clickReopen(user);

    await waitFor(() =>
      expect(updateProgramState).toHaveBeenCalledWith(
        'program-uuid',
        'completed-state-uuid',
        undefined,
        undefined,
        'reason-1-uuid',
      ),
    );
  });

  it('should tell the consultation pad the EOC is unlocked once the reopen succeeded', async () => {
    const user = userEvent.setup();
    renderModal();
    await chooseReason(user, 'Reopen reason 1');

    await clickReopen(user);

    await waitFor(() => expect(dispatchEocUnlocked).toHaveBeenCalledTimes(1));
  });

  it('should record an audit event for the reopen', async () => {
    const user = userEvent.setup();
    renderModal();
    await chooseReason(user, 'Reopen reason 1');

    await clickReopen(user);

    await waitFor(() =>
      expect(dispatchAuditEvent).toHaveBeenCalledWith({
        eventType: 'REOPEN_EOC',
        patientUuid: 'patient-uuid',
        messageParams: {
          programUuid: 'program-uuid',
          reason: 'Reopen reason 1',
        },
      }),
    );
  });

  it('should show the backend error message when the reopen fails', async () => {
    (updateProgramState as jest.Mock).mockRejectedValue(
      new Error('A reason is required to reopen the EOC'),
    );
    const user = userEvent.setup();
    renderModal();
    await chooseReason(user, 'Reopen reason 1');

    await clickReopen(user);

    await waitFor(() =>
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          message: 'A reason is required to reopen the EOC',
        }),
      ),
    );
    expect(onSuccess).not.toHaveBeenCalled();
    expect(dispatchAuditEvent).not.toHaveBeenCalled();
    expect(dispatchEocUnlocked).not.toHaveBeenCalled();
  });

  it('should fall back to a generic message when the failure has no message', async () => {
    (updateProgramState as jest.Mock).mockRejectedValue(new Error(''));
    const user = userEvent.setup();
    renderModal();
    await chooseReason(user, 'Reopen reason 1');

    await clickReopen(user);

    await waitFor(() =>
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          message: 'PROGRAM_REOPEN_EOC_ERROR_MESSAGE',
        }),
      ),
    );
  });

  it('should show an error when the reasons cannot be loaded', async () => {
    (searchFHIRConcepts as jest.Mock).mockRejectedValue(new Error('boom'));
    renderModal(
      new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    );

    await waitFor(() =>
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          message: 'PROGRAM_REOPEN_EOC_REASONS_LOAD_ERROR',
        }),
      ),
    );
  });
});
