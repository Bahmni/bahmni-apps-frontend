import { act } from '@testing-library/react';
import { visitSummaryFixture } from '../../domain/__tests__/admitFixtures';
import { getAdtInvalidationKeys } from '../../services/queryKeys';
import {
  admission,
  admit,
  arrangeHookMocks,
  bodyOfCall,
  failedRequest,
  freeBed,
  layout,
  mockAssign,
  mockBed,
  mockCreate,
  mockEndVisit,
  mockLayout,
  notificationsOf,
  setup,
} from './admitHookFixtures';

const mockAddNotification = jest.fn();
const clearSelectedBed = jest.fn();

jest.mock('@bahmni/widgets', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
  useActivePractitioner: () => ({ practitioner: { uuid: 'pr-1' } }),
}));
jest.mock('../../services/bed', () => ({
  getBedDetails: jest.fn(),
  assignBedToPatient: jest.fn(),
}));
jest.mock('../../services/ward', () => ({
  getAdmissionLocationDetail: jest.fn(),
}));
jest.mock('../../services/adtEncounter', () => ({
  createAdmissionEncounter: jest.fn(),
  endVisitAndCreateEncounter: jest.fn(),
}));
jest.mock('../../services/encounterConfig', () => ({
  getEncounterConfig: jest.fn(),
}));
jest.mock('../loginLocation', () => ({ readLoginLocationUuid: jest.fn() }));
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

describe('useAdmitPatient: the visit-type conflict branches', () => {
  const opd = visitSummaryFixture({ uuid: 'opd-visit', visitType: 'OPD' });

  it('DEF-ADMIT-02, BM-ADMIT-14: Yes ends the OPD visit and creates the encounter in one call, only after the bed was read, then assigns', async () => {
    const calls: string[] = [];
    mockBed.mockImplementation(() => {
      calls.push('bed');
      return Promise.resolve(freeBed);
    });
    mockEndVisit.mockImplementation(() => {
      calls.push('endVisit');
      return Promise.resolve(admission);
    });
    const { run } = setup();

    await run(admit({ branch: 'convert', visitSummary: opd }));

    expect(calls[0]).toBe('bed');
    expect(calls.indexOf('endVisit')).toBeGreaterThan(calls.indexOf('bed'));
    expect(mockEndVisit).toHaveBeenCalledWith(
      'opd-visit',
      expect.objectContaining({ visitTypeUuid: 'ipd-uuid' }),
    );
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockAssign).toHaveBeenCalledTimes(1);
  });

  it('DEF-ADMIT-05, DEF-ADMIT-26, DEF-ADMIT-25, BM-ADMIT-15, BM-ADMIT-54: Continue posts a plain encounter with the OPD type uuid (not IPD) and no visit uuid, after the same bed re-read', async () => {
    const { run } = setup();

    await run(admit({ branch: 'plain', visitSummary: opd }));

    // The re-read comes before the encounter, not only the verification read after the assignment (DEF-ADMIT-25).
    expect(mockBed.mock.invocationCallOrder[0]).toBeLessThan(
      mockCreate.mock.invocationCallOrder[0],
    );
    expect(mockEndVisit).not.toHaveBeenCalled();
    const body = bodyOfCall(mockCreate, 0);
    expect(body.visitTypeUuid).toBe('opd-uuid');
    expect(body).not.toHaveProperty('visitUuid');
  });

  it('BM-ADMIT-34: when the convert call fails no bed is assigned, the visit set is not invalidated and the error shows', async () => {
    mockEndVisit.mockRejectedValue(failedRequest(500));
    const { invalidatedKeys, run } = setup();

    await expect(
      run(admit({ branch: 'convert', visitSummary: opd })),
    ).rejects.toBeDefined();

    expect(mockAssign).not.toHaveBeenCalled();
    expect(invalidatedKeys()).toEqual([]);
    expect(lastNotification()).toMatchObject({ type: 'error' });
  });

  it('BM-ADMIT-14 (guard): a convert answered while no open visit is known behaves as a plain admit instead of ending a visit that does not exist', async () => {
    const { run } = setup();

    await run(admit({ branch: 'convert', visitSummary: null }));

    expect(mockEndVisit).not.toHaveBeenCalled();
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('DEF-ADMIT-03, BM-ADMIT-18: the "IPD Visit Started Successfully" notification comes only after the convert succeeded', async () => {
    let finishConvert: (value: unknown) => void = () => undefined;
    mockEndVisit.mockReturnValue(
      new Promise((resolve) => {
        finishConvert = resolve;
      }),
    );
    const { rendered } = setup();
    const input = admit({
      branch: 'convert',
      visitSummary: opd,
      infoToastAfterConvert: true,
    });

    act(() => rendered.result.current.mutate(input));
    await act(async () => undefined);
    expect(messages()).toEqual([]);

    await act(async () => finishConvert(admission));

    expect(messages().map((m) => [m.type, m.message, m.timeout])).toEqual([
      ['info', 'IPD Visit Started Successfully', 4000],
      ['success', 'Bed G4 is assigned successfully', 4000],
    ]);
  });
});

describe('useAdmitPatient: a bed that is taken', () => {
  const occupied = {
    ...freeBed,
    patients: [{ uuid: 'p2', identifier: 'IQ201', name: 'Jane Doe' }],
  };

  it('BM-ADMIT-26: a patient on the bed in the fresh read refuses the admit with their identifier, creates nothing, clears the selection and refreshes the grid', async () => {
    mockBed.mockResolvedValue(occupied);
    const { invalidatedKeys, run } = setup();

    const outcome = await run(admit());

    expect(outcome).toEqual({ kind: 'bed-taken', occupantIdentifier: 'IQ201' });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockEndVisit).not.toHaveBeenCalled();
    expect(mockAssign).not.toHaveBeenCalled();
    expect(lastNotification()).toEqual({
      type: 'error',
      title: 'Admission error',
      message:
        'Please select an available bed. This bed is already assigned to IQ201 ',
    });
    expect(clearSelectedBed).toHaveBeenCalledTimes(1);
    expect(invalidatedKeys()).toEqual(
      getAdtInvalidationKeys({
        patientUuid: 'p1',
        wardUuids: ['w1'],
        bedIds: [8],
      }),
    );
  });

  it('DEF-ADMIT-18, BM-ADMIT-46, BM-ADMIT-09: a bed the fresh ward layout marks OCCUPIED is refused although it lists no patient and the cached layout still says AVAILABLE, without an identifier', async () => {
    mockLayout.mockResolvedValue(layout('OCCUPIED'));
    const { client, run } = setup();
    // A cached layout that never goes stale: only an explicit fresh read of the layout can see the change.
    client.setQueryData(['inpatient', 'ward', 'w1'], layout('AVAILABLE'));

    const outcome = await run(admit());

    expect(outcome).toEqual({ kind: 'bed-taken', occupantIdentifier: null });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(lastNotification()?.message).toBe(
      'This bed is marked as occupied. Please select an available bed.',
    );
  });

  it('DEF-ADMIT-25, BM-ADMIT-53: on the convert branch the refusal comes BEFORE the OPD visit is ended', async () => {
    mockBed.mockResolvedValue(occupied);
    const { run } = setup();

    await run(
      admit({
        branch: 'convert',
        visitSummary: visitSummaryFixture({ visitType: 'OPD' }),
      }),
    );

    expect(mockEndVisit).not.toHaveBeenCalled();
    expect(mockAssign).not.toHaveBeenCalled();
  });
});
