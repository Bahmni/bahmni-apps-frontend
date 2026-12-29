import { getAdtInvalidationKeys } from '../../constants/queryKeys';
import { admitBedResponse } from '../../domain/__tests__/admitFixtures';
import { toDetailResponse } from '../../domain/__tests__/apiFixtures';
import { layoutItem } from '../../domain/__tests__/factories';
import {
  BED,
  admit,
  arrangeHookMocks,
  failedRequest,
  layout,
  mockAssign,
  mockBed,
  mockCreate,
  mockEndVisit,
  mockLayout,
  notificationsOf,
  retry,
  setup,
} from './admitHookFixtures';

const mockAddNotification = jest.fn();
let mockPractitioner: { uuid: string } | null = { uuid: 'pr-1' };
const clearSelectedBed = jest.fn();

jest.mock('@bahmni/widgets', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
  useActivePractitioner: () => ({ practitioner: mockPractitioner }),
}));
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getBedById: jest.fn(),
  assignBed: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
  createAdtEncounter: jest.fn(),
  endVisitAndCreateAdtEncounter: jest.fn(),
  getVisitTypes: jest.fn(),
}));
jest.mock('../../services/loginLocation', () => ({
  readLoginLocationUuid: jest.fn(),
}));
jest.mock('../useSelectedTargetBed');
jest.mock('../../providers/inpatientConfig', () => ({
  useInpatientConfig: jest.fn(),
}));

const messages = () => notificationsOf(mockAddNotification);
const lastNotification = () => messages().at(-1);

beforeEach(() => {
  jest.resetAllMocks();
  mockPractitioner = { uuid: 'pr-1' };
  arrangeHookMocks(clearSelectedBed);
});

describe('useAdmitPatient: failures never look like success', () => {
  it.each([500, 401])(
    "DEF-ADMIT-28, BM-ADMIT-28, BM-ADMIT-35, BM-LINK-29: a bed read that fails with %i ends the chain with one error and no success, nothing later runs and nothing is invalidated (the login redirect of a 401 is the shared client's)",
    async (status) => {
      mockBed.mockRejectedValue(failedRequest(status));
      const { run, invalidatedKeys } = setup();

      await expect(run(admit())).rejects.toBeDefined();

      expect(mockCreate).not.toHaveBeenCalled();
      expect(messages().map((m) => m.type)).toEqual(['error']);
      expect(invalidatedKeys()).toEqual([]);
    },
  );

  it('DEF-ADMIT-17, BM-ADMIT-29, BM-ADMIT-58: a failing encounter POST raises the generic error with the server detail after the first colon, which stays until dismissed; no bed is assigned', async () => {
    mockCreate.mockRejectedValue(
      failedRequest(500, { error: { message: 'Foo: Bar failed' } }),
    );
    const { run } = setup();

    await expect(run(admit())).rejects.toBeDefined();

    expect(lastNotification()).toEqual({
      type: 'error',
      title: 'Admission error',
      message:
        'Admission could not be completed. Please try again. (Bar failed)',
    });
    expect(mockAssign).not.toHaveBeenCalled();
  });

  it('DEF-ADMIT-08, BM-ADMIT-30: an encounter whose bed assignment fails (403) gives a partial outcome, ONE error notification, no success and the full invalidation set', async () => {
    mockAssign.mockRejectedValue(failedRequest(403));
    const { invalidatedKeys, run } = setup();

    const outcome = await run(admit());

    expect(outcome).toEqual({
      kind: 'partial',
      pending: {
        patientUuid: 'p1',
        encounterUuid: 'e1',
        bedId: 8,
        bedNumber: 'G4',
        wardUuid: 'w1',
      },
    });
    expect(messages()).toEqual([
      {
        type: 'error',
        title: 'Admission error',
        message:
          'The admission was recorded, but bed G4 could not be assigned.',
      },
    ]);
    expect(invalidatedKeys()).toEqual(
      getAdtInvalidationKeys({
        patientUuid: 'p1',
        wardUuids: ['w1'],
        bedIds: [8],
      }),
    );
  });

  it('BM-ADMIT-31: Retry re-reads the bed, assigns with the saved encounter and never creates a second encounter', async () => {
    const { run } = setup();

    const outcome = await run(retry());

    expect(outcome).toMatchObject({ kind: 'success', encounterUuid: 'e1' });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockEndVisit).not.toHaveBeenCalled();
    // The bed is read before the assignment and once more after it (the verification), the layout once.
    expect(mockBed).toHaveBeenCalledTimes(2);
    expect(mockLayout).toHaveBeenCalledTimes(1);
    const [readBefore, readAfter] = mockBed.mock.invocationCallOrder;
    expect(readBefore).toBeLessThan(mockAssign.mock.invocationCallOrder[0]);
    expect(mockAssign.mock.invocationCallOrder[0]).toBeLessThan(readAfter);
    expect(mockAssign).toHaveBeenCalledWith({
      bedId: 8,
      patientUuid: 'p1',
      encounterUuid: 'e1',
    });
    expect(lastNotification()?.message).toBe('Bed G4 is assigned successfully');
  });

  it('BM-ADMIT-32: Retry finds the bed taken meanwhile: the refusal shows and the selection is cleared so another bed can be chosen', async () => {
    mockBed.mockResolvedValue(
      admitBedResponse({ patients: [{ uuid: 'p2', identifier: 'IQ9' }] }),
    );
    const { run } = setup();

    const outcome = await run(retry());

    expect(outcome).toMatchObject({ kind: 'bed-taken' });
    expect(mockAssign).not.toHaveBeenCalled();
    expect(clearSelectedBed).toHaveBeenCalledTimes(1);
    expect(lastNotification()?.message).toBe(
      'Please select an available bed. This bed is already assigned to IQ9 ',
    );
  });

  it('BM-ADMIT-62: Retry for a newly chosen bed G6 re-reads, assigns and verifies bed G6 in its ward', async () => {
    const g6 = { ...BED, bedId: 9, bedNumber: 'G6', wardUuid: 'w2' };
    mockBed.mockResolvedValue(admitBedResponse({ bedId: 9, bedNumber: 'G6' }));
    mockLayout.mockResolvedValue(
      toDetailResponse({
        ...layout(),
        uuid: 'w2',
        bedLayouts: [layoutItem({ bedId: 9, status: 'AVAILABLE' })],
      }),
    );
    const { invalidatedKeys, run } = setup();

    await run(retry(g6));

    expect(mockBed).toHaveBeenCalledWith(9);
    expect(mockLayout).toHaveBeenCalledWith('w2');
    expect(mockAssign).toHaveBeenCalledWith({
      bedId: 9,
      patientUuid: 'p1',
      encounterUuid: 'e1',
    });
    expect(lastNotification()?.message).toBe('Bed G6 is assigned successfully');
    expect(invalidatedKeys()).toContainEqual(['inpatient', 'bed', 9]);
  });

  it('BM-ADMIT-49: without an active practitioner the chain stops before the encounter instead of sending providers: []', async () => {
    mockPractitioner = null;
    const { run } = setup();

    await expect(run(admit())).rejects.toBeDefined();

    expect(mockCreate).not.toHaveBeenCalled();
    expect(lastNotification()?.type).toBe('error');
  });
});
