import { act } from '@testing-library/react';
import { getAdtInvalidationKeys } from '../../constants/queryKeys';
import {
  admitBedResponse,
  encounterConfigFixture,
  visitSummaryFixture,
} from '../../domain/__tests__/admitFixtures';
import {
  admission,
  admit,
  arrangeHookMocks,
  bodyOfCall,
  failedRequest,
  freeBed,
  freeBedResponse,
  layoutResponse,
  mockAssign,
  mockBed,
  mockConfig,
  mockCreate,
  mockEncounterConfig,
  mockEndVisit,
  mockLayout,
  mockLocation,
  notificationsOf,
  setup,
} from './admitHookFixtures';

const mockAddNotification = jest.fn();
const clearSelectedBed = jest.fn();

jest.mock('@bahmni/widgets', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
  useActivePractitioner: () => ({ practitioner: { uuid: 'pr-1' } }),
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
  arrangeHookMocks(clearSelectedBed);
});

describe('useAdmitPatient: a plain admit', () => {
  it('DEF-ADMIT-08, DEF-ADMIT-06, BM-ADMIT-09, BM-ADMIT-47: reads the bed and the layout fresh, creates the encounter with the six-key body, assigns the bed with the encounter uuid of the response, reads it again, then announces "Bed G4 is assigned successfully" for 4 s', async () => {
    const calls: string[] = [];
    mockBed.mockImplementation(() => {
      calls.push('bed');
      return Promise.resolve(freeBedResponse);
    });
    mockLayout.mockImplementation(() => {
      calls.push('layout');
      return Promise.resolve(layoutResponse());
    });
    mockCreate.mockImplementation(() => {
      calls.push('encounter');
      return Promise.resolve(admission);
    });
    mockAssign.mockImplementation(() => {
      calls.push('assign');
      return Promise.resolve(freeBedResponse);
    });
    const { client, run } = setup();
    // A cached read that would block the bed: only a fresh read passes.
    client.setQueryData(['inpatient', 'bed', 8], {
      ...freeBed,
      patients: [{ uuid: 'other' }],
    });

    const outcome = await run(admit());

    expect(outcome).toEqual({
      kind: 'success',
      encounterUuid: 'e1',
      bedConflict: false,
    });
    expect(calls.slice(0, 2).sort()).toEqual(['bed', 'layout']);
    expect(calls.slice(2)).toEqual(['encounter', 'assign', 'bed']);
    expect(mockCreate).toHaveBeenCalledWith({
      patientUuid: 'p1',
      encounterTypeUuid: 'admission-uuid',
      visitTypeUuid: 'ipd-uuid',
      observations: [],
      locationUuid: 'loc-1',
      providers: [{ uuid: 'pr-1' }],
    });
    expect(mockAssign).toHaveBeenCalledWith({
      bedId: 8,
      patientUuid: 'p1',
      encounterUuid: 'e1',
    });
    expect(lastNotification()).toEqual({
      type: 'success',
      title: 'Bed assigned',
      message: 'Bed G4 is assigned successfully',
      timeout: 4000,
    });
    expect(clearSelectedBed).toHaveBeenCalledTimes(1);
    // BM-ADMIT-47: a plain admit never ends a visit.
    expect(mockEndVisit).not.toHaveBeenCalled();
  });

  it('BM-ADMIT-51: after success exactly the ADT key set is invalidated, the room-list prefix and the visits key included, never the queue definitions', async () => {
    const { invalidatedKeys, run } = setup();

    await run(admit());

    const keys = invalidatedKeys();
    expect(keys).toEqual(
      getAdtInvalidationKeys({
        patientUuid: 'p1',
        wardUuids: ['w1'],
        bedIds: [8],
      }),
    );
    expect(keys).toContainEqual(['inpatient', 'roomList']);
    expect(keys).toContainEqual(['inpatient', 'visits', 'p1']);
    expect(keys).not.toContainEqual(['inpatient', 'queueConfig']);
  });

  it('DEF-ADMIT-15, BM-ADMIT-57: the login location is read when the admit is submitted, not when the hook was created', async () => {
    mockLocation.mockReturnValue('loc-old');
    const { run } = setup();
    mockLocation.mockReturnValue('loc-new');

    await run(admit());

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ locationUuid: 'loc-new' }),
    );
  });

  it('FR-ADMIT-023: without a login location nothing is posted and the localized "location could not be determined" error is raised', async () => {
    mockLocation.mockReturnValue(undefined);
    const { run } = setup();

    await expect(run(admit())).rejects.toBeDefined();

    expect(mockCreate).not.toHaveBeenCalled();
    expect(lastNotification()?.type).toBe('error');
  });

  it('DEF-ADMIT-10, BM-ADMIT-36: a second patient on the bed in the verification read replaces the success toast by a warning, and everything is invalidated', async () => {
    mockBed
      .mockResolvedValueOnce(freeBedResponse)
      .mockResolvedValueOnce(
        admitBedResponse({ patients: [{ uuid: 'p1' }, { uuid: 'p2' }] }),
      );
    const { invalidatedKeys, run } = setup();

    const outcome = await run(admit());

    expect(outcome).toMatchObject({ kind: 'success', bedConflict: true });
    expect(messages()).toEqual([
      {
        type: 'warning',
        title: 'Admission needs attention',
        message:
          'Bed G4 is now assigned to more than one patient. Please review the bed.',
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

  it('plan OP-1: when the verification read cannot be made the assignment, which succeeded, is still announced as a success (plan OP-1)', async () => {
    mockBed
      .mockResolvedValueOnce(freeBedResponse)
      .mockRejectedValueOnce(failedRequest(500));
    const { run } = setup();

    const outcome = await run(admit());

    expect(outcome).toMatchObject({ kind: 'success', bedConflict: false });
    expect(lastNotification()?.type).toBe('success');
  });

  it('DEF-ADMIT-04, BM-ADMIT-37: two quick submits run exactly one chain', async () => {
    const { rendered } = setup();

    await act(async () => {
      rendered.result.current.mutate(admit());
      rendered.result.current.mutate(admit());
    });

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockAssign).toHaveBeenCalledTimes(1);
  });

  it('DEF-ADMIT-13, BM-ADMIT-10: a typed note and the notes concept reach the encounter as one trimmed observation; spaces only, or no concept, give none', async () => {
    const { run } = setup();
    const noteConcept = { uuid: 'c1', name: 'Adt Notes', dataType: 'Text' };

    await run(admit({ noteText: ' Needs isolation ', noteConcept }));
    await run(admit({ noteText: 'ignored', noteConcept: null }));
    await run(admit({ noteText: '   ', noteConcept }));

    expect(bodyOfCall(mockCreate, 0).observations).toEqual([
      { concept: noteConcept, value: 'Needs isolation', groupMembers: [] },
    ]);
    expect(bodyOfCall(mockCreate, 1).observations).toEqual([]);
    expect(bodyOfCall(mockCreate, 2).observations).toEqual([]);
  });

  it.each([
    [
      'BM-ADMIT-23: no ADMISSION encounter type',
      () =>
        mockEncounterConfig.mockResolvedValue(
          encounterConfigFixture({ encounterTypes: {} }),
        ),
      admit(),
      'The ADMISSION encounter type is not configured on the server.',
    ],
    [
      'BM-ADMIT-22: no default visit type',
      () => mockConfig.mockReturnValue({ inpatientConfig: {} }),
      admit(),
      'Please configure a default visit type',
    ],
    [
      'BM-ADMIT-22: no default visit type even though the open visit type would resolve',
      () => mockConfig.mockReturnValue({ inpatientConfig: {} }),
      admit({ visitSummary: visitSummaryFixture({ visitType: 'OPD' }) }),
      'Please configure a default visit type',
    ],
    [
      'BM-ADMIT-22: a default visit type the server does not know',
      () =>
        mockConfig.mockReturnValue({
          inpatientConfig: { defaultVisitType: 'Foo' },
        }),
      admit(),
      'Please configure a valid default visit type',
    ],
    [
      'BM-ADMIT-15: an open visit whose type the server does not know',
      () => undefined,
      admit({ visitSummary: visitSummaryFixture({ visitType: 'Mystery' }) }),
      "The patient's current visit type is not configured on the server.",
    ],
  ])(
    '%s: nothing is posted and the error stays until dismissed',
    async (_title, arrange, input, message) => {
      arrange();
      const { run } = setup();

      const outcome = await run(input);

      expect(outcome.kind).toBe('config-error');
      expect(mockCreate).not.toHaveBeenCalled();
      expect(mockEndVisit).not.toHaveBeenCalled();
      expect(mockAssign).not.toHaveBeenCalled();
      expect(lastNotification()).toEqual({
        type: 'error',
        title: 'Admission error',
        message,
      });
    },
  );
});
