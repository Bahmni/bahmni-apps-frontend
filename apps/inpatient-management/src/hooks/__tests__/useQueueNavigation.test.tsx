import { useNotification } from '@bahmni/widgets';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { LEGACY_PATIENT_FORWARD_URL } from '../../constants/queue';
import type { QueueRowView } from '../../domain/mapQueueRow';
import { useQueueNavigation } from '../useQueueNavigation';

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useNotification: jest.fn(),
}));

const addNotification = jest.fn();
const assign = jest.fn();
const originalLocation = globalThis.location;
const ORIGIN = 'https://bahmni.example.org';

const row = (overrides: Partial<QueueRowView> = {}): QueueRowView => ({
  uuid: 'p1',
  name: 'ZZ SpikeOne',
  identifier: 'ABC200002',
  extraIdentifier: 'ABC200002',
  activeVisitUuid: 'V1',
  hasBeenAdmitted: false,
  display: 'ABC200002 - ZZ SpikeOne',
  ...overrides,
});

const setup = () =>
  renderHook(
    () => ({ navigation: useQueueNavigation(), location: useLocation() }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter
          initialEntries={['/inpatient-management/ward-management/queues']}
        >
          {children}
        </MemoryRouter>
      ),
    },
  );

const openRow = (
  result: ReturnType<typeof setup>['result'],
  forwardUrl: string | undefined,
  target: QueueRowView,
) =>
  act(() => {
    result.current.navigation.open(forwardUrl, target);
  });

beforeEach(() => {
  jest.clearAllMocks();
  (useNotification as jest.Mock).mockReturnValue({ addNotification });
  delete (globalThis as unknown as { location: unknown }).location;
  (
    globalThis as unknown as { location: { assign: jest.Mock; origin: string } }
  ).location = { assign, origin: ORIGIN };
});

afterEach(() => {
  (globalThis as unknown as { location: Location }).location = originalLocation;
});

describe('useQueueNavigation', () => {
  it('BM-QUEUE-32: the shipped forwardUrl opens the patient route inside this app, without a page load', () => {
    const { result } = setup();

    openRow(result, LEGACY_PATIENT_FORWARD_URL, row());

    expect(result.current.location.pathname).toBe(
      '/inpatient-management/ward-management/beds/patient/p1',
    );
    expect(assign).not.toHaveBeenCalled();
    expect(addNotification).not.toHaveBeenCalled();
  });

  it('BM-QUEUE-33: a configured url is opened in the same tab with its tokens filled in', () => {
    const { result } = setup();

    openRow(result, '/other/{{patientUuid}}/{{visitUuid}}', row());

    expect(assign).toHaveBeenCalledWith(`${ORIGIN}/other/p1/V1`);
    expect(result.current.location.pathname).toBe(
      '/inpatient-management/ward-management/queues',
    );
  });

  it('BM-QUEUE-33: a patient without an active visit raises the no-active-visit error and does not navigate', () => {
    const { result } = setup();

    openRow(result, '/other/{{visitUuid}}', row({ activeVisitUuid: null }));

    expect(assign).not.toHaveBeenCalled();
    expect(addNotification).toHaveBeenCalledTimes(1);
    expect(addNotification).toHaveBeenCalledWith({
      type: 'error',
      title: 'Patient link',
      message: 'The patient has no active visit at this location.',
    });
  });

  it('BM-QUEUE-34: a url on another origin raises the invalid-link error and does not navigate', () => {
    const { result } = setup();

    openRow(result, 'https://evil.example/{{patientUuid}}', row());

    expect(assign).not.toHaveBeenCalled();
    expect(result.current.location.pathname).toBe(
      '/inpatient-management/ward-management/queues',
    );
    expect(addNotification).toHaveBeenCalledTimes(1);
    expect(addNotification).toHaveBeenCalledWith({
      type: 'error',
      title: 'Patient link',
      message: 'The configured patient link is not valid.',
    });
  });

  it('BM-QUEUE-35: a row without a uuid neither navigates nor notifies', () => {
    const { result } = setup();

    openRow(result, LEGACY_PATIENT_FORWARD_URL, row({ uuid: '' }));

    expect(result.current.location.pathname).toBe(
      '/inpatient-management/ward-management/queues',
    );
    expect(assign).not.toHaveBeenCalled();
    expect(addNotification).not.toHaveBeenCalled();
  });
});
