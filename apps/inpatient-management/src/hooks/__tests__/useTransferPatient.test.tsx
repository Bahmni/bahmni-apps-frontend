import { del, endVisitAndCreateAdtEncounter } from '@bahmni/services';
import { act } from '@testing-library/react';
import { getAdtInvalidationKeys } from '../../constants/queryKeys';
import {
  admitBedResponse,
  encounterConfigFixture,
} from '../../domain/__tests__/admitFixtures';
import {
  admission,
  arrangeAdtMocks,
  bedResponse,
  failedRequest,
  layoutResponse,
  mockAssign,
  mockBed,
  mockCreateTransfer,
  mockLayout,
  mockLocation,
  mockVisitList,
  mockVisitTypes,
  notificationsOf,
  openVisit,
  setupTransfer,
  transferInput,
} from './transferAdtFixtures';

const mockAddNotification = jest.fn();
const clearSelectedBed = jest.fn();

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useNotification: () => ({ addNotification: mockAddNotification }),
  useActivePractitioner: () => ({ practitioner: { uuid: 'pr-1' } }),
}));
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getOpenVisitsByPatient: jest.fn(),
  getVisitTypes: jest.fn(),
  getBedById: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
  createAdtEncounter: jest.fn(),
  assignBed: jest.fn(),
  getBedsByPatient: jest.fn(),
  createDischargeEncounter: jest.fn(),
  endVisitAndCreateAdtEncounter: jest.fn(),
  del: jest.fn(),
}));
jest.mock('../../services/loginLocation', () => ({
  readLoginLocationUuid: jest.fn(),
}));
jest.mock('../useSelectedTargetBed');
jest.mock('../useVisitLocation');

beforeEach(() => {
  jest.resetAllMocks();
  arrangeAdtMocks(clearSelectedBed);
});

const lastNotification = () => notificationsOf(mockAddNotification).at(-1);
const mockDel = del as unknown as jest.Mock;
const mockEndVisit = endVisitAndCreateAdtEncounter as jest.Mock;

describe('useTransferPatient', () => {
  it('BM-XFER-05, BM-XFER-21: runs the fresh visit check, the fresh bed and layout reads, the TRANSFER encounter, the assign and the verification in order, then announces the target bed', async () => {
    const calls: string[] = [];
    mockVisitList.mockImplementation(() => {
      calls.push('visits');
      return Promise.resolve([openVisit()]);
    });
    mockBed.mockImplementation(() => {
      calls.push('bed');
      return Promise.resolve(bedResponse());
    });
    mockLayout.mockImplementation(() => {
      calls.push('layout');
      return Promise.resolve(layoutResponse());
    });
    mockCreateTransfer.mockImplementation(() => {
      calls.push('encounter');
      return Promise.resolve(admission);
    });
    mockAssign.mockImplementation(() => {
      calls.push('assign');
      return Promise.resolve(bedResponse());
    });
    const { run } = setupTransfer();

    const outcome = await run(transferInput());

    expect(outcome).toEqual({
      kind: 'success',
      encounterUuid: 'e1',
      bedConflict: false,
    });
    expect(calls[0]).toBe('visits');
    expect(calls.slice(1, 3).sort()).toEqual(['bed', 'layout']);
    expect(calls.slice(3)).toEqual(['encounter', 'assign', 'bed']);
    expect(mockCreateTransfer).toHaveBeenCalledWith({
      patientUuid: 'p1',
      encounterTypeUuid: 'transfer-uuid',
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
      title: 'Patient transferred',
      message: 'Bed G4 is assigned successfully',
      timeout: 4000,
    });
    expect(clearSelectedBed).toHaveBeenCalledTimes(1);
    // BM-XFER-21: the old bed is released by the server inside the assign call.
    expect(mockDel).not.toHaveBeenCalled();
    expect(mockEndVisit).not.toHaveBeenCalled();
  });

  it('BM-XFER-09, DEF-XFER-02: a failed bed read announces the transfer error and sends nothing', async () => {
    mockBed.mockRejectedValueOnce(failedRequest(500));
    const { run } = setupTransfer();

    await expect(run(transferInput())).rejects.toThrow();

    expect(mockCreateTransfer).not.toHaveBeenCalled();
    expect(lastNotification()).toMatchObject({
      type: 'error',
      title: 'Transfer error',
    });
  });

  it('BM-XFER-18, BM-XFER-26, BM-XFER-28, DEF-XFER-04: after success exactly the ADT key set for the old and new bed/ward is invalidated, once, and never the queue definitions', async () => {
    const { invalidatedKeys, run } = setupTransfer();

    await run(
      transferInput({
        from: {
          bedId: 6,
          bedNumber: 'G2',
          wardUuid: 'w2',
          wardName: 'Emergency',
          roomName: 'E2',
        },
      }),
    );

    expect(invalidatedKeys()).toEqual(
      getAdtInvalidationKeys({
        patientUuid: 'p1',
        wardUuids: ['w1', 'w2'],
        bedIds: [8, 6],
      }),
    );
    expect(invalidatedKeys()).not.toContainEqual(['inpatient', 'queueConfig']);
  });

  it('BM-XFER-07, BM-XFER-08: a taken bed names its occupant from the display when there is no identifier, creates no encounter, clears the selection and refetches', async () => {
    mockBed.mockResolvedValue(
      admitBedResponse({
        patients: [{ uuid: 'other', name: 'Jane Doe' }],
      }),
    );
    const { run, invalidatedKeys } = setupTransfer();

    const outcome = await run(transferInput());

    expect(outcome).toEqual({
      kind: 'bed-taken',
      occupantIdentifier: 'Jane Doe',
    });
    expect(mockCreateTransfer).not.toHaveBeenCalled();
    expect(clearSelectedBed).toHaveBeenCalledTimes(1);
    expect(invalidatedKeys()).toContainEqual(['inpatient', 'bed', 8]);
    expect(lastNotification()?.message).toContain(
      'This bed is already assigned to Jane Doe',
    );
  });

  it('BM-XFER-11, BM-XFER-12, DEF-XFER-03: a failed assign is a partial outcome with no success; Retry re-reads, assigns and verifies with the saved encounter and never creates a second one', async () => {
    mockAssign.mockRejectedValueOnce(failedRequest(403));
    const { invalidatedKeys, run: runOnce } = setupTransfer();
    const partial = await runOnce(transferInput());

    expect(partial.kind).toBe('partial');
    // DEF-XFER-03: the partial failure refetches the old and target bed/ward so the queues and views recover.
    expect(invalidatedKeys()).toEqual(
      getAdtInvalidationKeys({
        patientUuid: 'p1',
        wardUuids: ['w1', 'w1'],
        bedIds: [8, 6],
      }),
    );
    expect(mockCreateTransfer).toHaveBeenCalledTimes(1);
    expect(lastNotification()).toMatchObject({
      type: 'error',
      message:
        'The transfer was recorded, but bed G4 could not be assigned. The patient is still in bed G2.',
    });
    expect(clearSelectedBed).not.toHaveBeenCalled();

    mockAssign.mockResolvedValue(bedResponse());
    mockVisitList.mockClear();
    mockBed.mockClear();
    mockCreateTransfer.mockClear();

    const retried = await runOnce({
      mode: 'retry',
      pending: (partial as Extract<typeof partial, { kind: 'partial' }>)
        .pending,
    });

    expect(retried.kind).toBe('success');
    expect(mockVisitList).not.toHaveBeenCalled();
    expect(mockCreateTransfer).not.toHaveBeenCalled();
    expect(mockBed).toHaveBeenCalledTimes(2);
    expect(mockAssign).toHaveBeenCalledTimes(2);
  });

  it('BM-XFER-11, AD-12 b: a failed assign with a server message shows the partial text followed by the server detail line', async () => {
    mockAssign.mockRejectedValueOnce(
      failedRequest(403, { error: { message: 'Privilege required' } }),
    );
    const { run } = setupTransfer();

    const outcome = await run(transferInput());

    expect(outcome.kind).toBe('partial');
    expect(lastNotification()).toMatchObject({
      type: 'error',
      message:
        'The transfer was recorded, but bed G4 could not be assigned. The patient is still in bed G2. (Privilege required)',
    });
  });

  it('BM-XFER-27, DEF-XFER-11: no open visit stops before any bed read or POST', async () => {
    mockVisitList.mockResolvedValue([]);
    const { run } = setupTransfer();

    const outcome = await run(transferInput());

    expect(outcome).toEqual({ kind: 'no-active-visit' });
    expect(mockBed).not.toHaveBeenCalled();
    expect(mockCreateTransfer).not.toHaveBeenCalled();
    expect(lastNotification()?.message).toBe(
      'No active visit found for this patient',
    );
  });

  it('BM-XFER-14, DEF-XFER-13: an unknown open visit type refuses before any POST', async () => {
    mockVisitList.mockResolvedValue([
      openVisit({ visitType: { name: 'DAYCARE', display: 'DAYCARE' } }),
    ]);
    const { run } = setupTransfer();

    const outcome = await run(transferInput());

    expect(outcome).toEqual({
      kind: 'config-error',
      code: 'VISIT_TYPE_UNKNOWN',
    });
    expect(mockCreateTransfer).not.toHaveBeenCalled();
    expect(lastNotification()?.message).toBe(
      "The patient's current visit type is not configured on the server.",
    );
  });

  it('BM-XFER-10, DEF-XFER-02: a failed encounter POST announces the failure with the server detail line and leaves the retry possible', async () => {
    mockCreateTransfer.mockRejectedValueOnce(
      failedRequest(500, { error: { message: 'Foo: Bar failed' } }),
    );
    const { run } = setupTransfer();

    await expect(run(transferInput())).rejects.toThrow();

    expect(lastNotification()).toMatchObject({
      type: 'error',
      title: 'Transfer error',
      message:
        'The transfer could not be completed. Please try again. (Bar failed)',
    });
    expect(clearSelectedBed).not.toHaveBeenCalled();

    // The failed chain leaves no sticky state: a second Move runs again and succeeds (DEF-XFER-02).
    mockCreateTransfer.mockResolvedValue(admission);
    const retried = await run(transferInput());
    expect(retried.kind).toBe('success');
  });

  it('BM-XFER-06: a note reaches the TRANSFER POST body as one observation', async () => {
    const { run } = setupTransfer();

    await run(
      transferInput({
        noteText: 'Moved for isolation',
        noteConcept: { uuid: 'c1', name: 'Adt Notes', dataType: 'Text' },
      }),
    );

    expect(mockCreateTransfer).toHaveBeenCalledWith(
      expect.objectContaining({
        observations: [
          {
            concept: { uuid: 'c1', name: 'Adt Notes', dataType: 'Text' },
            value: 'Moved for isolation',
            groupMembers: [],
          },
        ],
      }),
    );
  });

  it('BM-XFER-20, DEF-XFER-05: an OPD open visit sends the OPD type uuid in the POST', async () => {
    mockVisitList.mockResolvedValue([
      openVisit({ visitType: { name: 'OPD', display: 'OPD' } }),
    ]);
    const { run } = setupTransfer();

    await run(transferInput());

    expect(mockCreateTransfer).toHaveBeenCalledWith(
      expect.objectContaining({ visitTypeUuid: 'opd-uuid' }),
    );
  });

  it('BM-XFER-19, DEF-XFER-07: a verification read that finds another patient replaces the success with the conflict warning', async () => {
    mockBed.mockResolvedValueOnce(bedResponse()).mockResolvedValueOnce(
      admitBedResponse({
        patients: [{ uuid: 'other', identifier: 'IQ201' }],
      }),
    );
    const { run } = setupTransfer();

    const outcome = await run(transferInput());

    expect(outcome).toEqual({
      kind: 'success',
      encounterUuid: 'e1',
      bedConflict: true,
    });
    expect(lastNotification()).toMatchObject({
      type: 'warning',
      message:
        'Bed G4 is now assigned to more than one patient. Please review the bed.',
    });
  });

  it('BM-XFER-12: a retry that finds the target taken reports the taken bed and assigns nothing', async () => {
    mockBed.mockResolvedValue(
      admitBedResponse({ patients: [{ uuid: 'other', identifier: 'IQ9' }] }),
    );
    const { run } = setupTransfer();

    const outcome = await run({
      mode: 'retry',
      pending: {
        patientUuid: 'p1',
        encounterUuid: 'e1',
        toBedId: 8,
        toBedNumber: 'G4',
        toWardUuid: 'w1',
        fromBedId: 6,
        fromBedNumber: 'G2',
        fromWardUuid: 'w1',
      },
    });

    expect(outcome).toEqual({
      kind: 'bed-taken',
      occupantIdentifier: 'IQ9',
    });
    expect(mockAssign).not.toHaveBeenCalled();
  });

  it('BM-XFER-27, FR-XFER-017: a failed visit lookup refuses with the visit-check error and sends nothing', async () => {
    mockVisitList.mockRejectedValue(new Error('offline'));
    const { invalidatedKeys, run } = setupTransfer();
    await expect(run(transferInput())).resolves.toEqual({
      kind: 'visit-check-failed',
    });
    expect(mockBed).not.toHaveBeenCalled();
    expect(invalidatedKeys()).toEqual([]);
    expect(clearSelectedBed).not.toHaveBeenCalled();
    expect(lastNotification()).toMatchObject({
      type: 'error',
      message: "Could not check the patient's visit. Please try again.",
    });
  });

  it('BM-XFER-13: a configuration without TRANSFER refuses before any POST', async () => {
    mockVisitTypes.mockResolvedValue(
      encounterConfigFixture({ encounterTypes: {} }),
    );
    const { run } = setupTransfer();

    await expect(run(transferInput())).resolves.toEqual({
      kind: 'config-error',
      code: 'ENCOUNTER_TYPE_MISSING',
    });
    expect(mockCreateTransfer).not.toHaveBeenCalled();
    expect(lastNotification()).toMatchObject({
      type: 'error',
      title: 'Transfer error',
      message: 'The TRANSFER encounter type is not configured on the server.',
    });
  });

  it('BM-XFER-14: a visit without a type name refuses before any POST', async () => {
    mockVisitList.mockResolvedValue([openVisit({ visitType: null })]);
    const { run } = setupTransfer();

    await expect(run(transferInput())).resolves.toEqual({
      kind: 'config-error',
      code: 'VISIT_TYPE_UNKNOWN',
    });
    expect(mockCreateTransfer).not.toHaveBeenCalled();
  });

  it('FR-XFER-004 step 3: a missing login location stops the chain before the encounter', async () => {
    mockLocation.mockReturnValue(null);
    const { run } = setupTransfer();

    await expect(run(transferInput())).rejects.toThrow();

    expect(mockCreateTransfer).not.toHaveBeenCalled();
  });

  it('BM-XFER-15: a double activation while the chain runs starts exactly one chain', async () => {
    let release: () => void = () => undefined;
    mockCreateTransfer.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve(admission);
        }),
    );
    const { rendered } = setupTransfer();

    act(() => {
      rendered.result.current.mutate(transferInput());
      rendered.result.current.mutate(transferInput());
    });
    await act(async () => {
      release();
      await Promise.resolve();
    });

    expect(mockCreateTransfer).toHaveBeenCalledTimes(1);
  });
});
