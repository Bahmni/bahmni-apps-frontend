import { del, endVisitAndCreateAdtEncounter } from '@bahmni/services';
import { act } from '@testing-library/react';
import { getAdtInvalidationKeys } from '../../constants/queryKeys';
import { encounterConfigFixture } from '../../domain/__tests__/admitFixtures';
import {
  admission,
  arrangeAdtMocks,
  bedResponse,
  dischargeInput,
  failedRequest,
  mockBedsOfPatient,
  mockDischarge,
  mockLocation,
  mockVisitTypes,
  notificationsOf,
  setupDischarge,
} from './transferAdtFixtures';

const mockAddNotification = jest.fn();
const clearSelectedBed = jest.fn();
let mockPractitioner: { uuid: string } | null = { uuid: 'pr-1' };

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useNotification: () => ({ addNotification: mockAddNotification }),
  useActivePractitioner: () => ({ practitioner: mockPractitioner }),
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
  mockPractitioner = { uuid: 'pr-1' };
  arrangeAdtMocks(clearSelectedBed);
});

const lastNotification = () => notificationsOf(mockAddNotification).at(-1);
const mockDel = del as unknown as jest.Mock;
const mockEndVisit = endVisitAndCreateAdtEncounter as jest.Mock;

describe('useDischargePatient', () => {
  it('BM-DISCH-06, BM-DISCH-16, BM-DISCH-19, BM-DISCH-20, DEF-DISCH-09: reads the patient bed fresh, posts the discharge body without visitTypeUuid, then announces the bed captured before the refetch', async () => {
    const calls: string[] = [];
    mockBedsOfPatient.mockImplementation(() => {
      calls.push('beds');
      return Promise.resolve([bedResponse(7, 'G3')]);
    });
    mockDischarge.mockImplementation(() => {
      calls.push('discharge');
      return Promise.resolve(admission);
    });
    const { invalidatedKeys, run } = setupDischarge();

    const outcome = await run(dischargeInput({ noteText: 'Recovered' }));

    expect(outcome).toEqual({
      kind: 'success',
      encounterUuid: 'e1',
      visitUuid: 'v1',
      bedNumber: 'G3',
    });
    expect(calls).toEqual(['beds', 'discharge']);
    expect(mockDischarge).toHaveBeenCalledWith({
      patientUuid: 'p1',
      encounterTypeUuid: 'discharge-uuid',
      observations: [],
      locationUuid: 'loc-1',
      providers: [{ uuid: 'pr-1' }],
    });
    expect(lastNotification()).toEqual({
      type: 'success',
      title: 'Patient discharged',
      message: 'Successfully discharged from G3',
      timeout: 4000,
    });
    expect(clearSelectedBed).toHaveBeenCalledTimes(1);
    expect(invalidatedKeys()).toEqual(
      getAdtInvalidationKeys({
        patientUuid: 'p1',
        wardUuids: ['w1'],
        bedIds: [7],
      }),
    );
    // BM-DISCH-08: the server releases the bed; the client never calls DELETE /beds or ends the visit.
    expect(mockDel).not.toHaveBeenCalled();
    expect(mockEndVisit).not.toHaveBeenCalled();
  });

  it('BM-DISCH-09, BM-DISCH-22, DEF-DISCH-08: an already released bed closes the flow, sends no POST and still invalidates the ADT set', async () => {
    mockBedsOfPatient.mockResolvedValue([]);
    const { run, invalidatedKeys } = setupDischarge();

    const outcome = await run(dischargeInput());

    expect(outcome).toEqual({ kind: 'already-released' });
    expect(mockDischarge).not.toHaveBeenCalled();
    expect(invalidatedKeys()).toEqual(
      getAdtInvalidationKeys({
        patientUuid: 'p1',
        wardUuids: ['w1'],
        bedIds: [7],
      }),
    );
    expect(lastNotification()?.message).toBe(
      'This patient no longer has a bed. The view has been refreshed.',
    );
  });

  it('BM-DISCH-10, BM-DISCH-17, DEF-DISCH-06: a refused POST announces the generic message with the server detail line and nothing succeeds', async () => {
    mockDischarge.mockRejectedValueOnce(
      failedRequest(403, {
        error: { message: 'Privileges required: Edit Encounters' },
      }),
    );
    const { run } = setupDischarge();

    await expect(run(dischargeInput())).rejects.toThrow();

    expect(lastNotification()).toEqual(
      expect.objectContaining({
        type: 'error',
        title: 'Discharge error',
        message:
          'The discharge could not be completed. Please try again. (Privileges required: Edit Encounters)',
      }),
    );
    expect(clearSelectedBed).not.toHaveBeenCalled();
  });

  it('BM-DISCH-06: a note reaches the DISCHARGE POST body as one observation', async () => {
    const { run } = setupDischarge();

    await run(
      dischargeInput({
        noteText: 'Recovered',
        noteConcept: { uuid: 'c1', name: 'Adt Notes', dataType: 'Text' },
      }),
    );

    expect(mockDischarge).toHaveBeenCalledWith(
      expect.objectContaining({
        observations: [
          {
            concept: { uuid: 'c1', name: 'Adt Notes', dataType: 'Text' },
            value: 'Recovered',
            groupMembers: [],
          },
        ],
      }),
    );
  });

  it('BM-DISCH-10: a 500 with a server message shows it as the detail line', async () => {
    mockDischarge.mockRejectedValueOnce(
      failedRequest(500, { error: { message: 'Foo: Bar failed' } }),
    );
    const { run } = setupDischarge();

    await expect(run(dischargeInput())).rejects.toThrow();

    expect(lastNotification()?.message).toBe(
      'The discharge could not be completed. Please try again. (Bar failed)',
    );

    // The dialog stays open and a retry re-runs the fresh bed read and the POST (FR-DISCH-007).
    mockDischarge.mockResolvedValue(admission);
    const retried = await run(dischargeInput());
    expect(retried.kind).toBe('success');
  });

  it('BM-DISCH-11: a configuration without DISCHARGE sends no POST', async () => {
    mockVisitTypes.mockResolvedValue(
      encounterConfigFixture({ encounterTypes: {} }),
    );
    const { run } = setupDischarge();

    await expect(run(dischargeInput())).resolves.toEqual({
      kind: 'config-error',
      code: 'ENCOUNTER_TYPE_MISSING',
    });
    expect(mockDischarge).not.toHaveBeenCalled();
  });

  it('BM-DISCH-21: a missing practitioner uuid throws before any POST', async () => {
    mockPractitioner = null;
    const { run } = setupDischarge();

    await expect(run(dischargeInput())).rejects.toThrow();
    expect(mockDischarge).not.toHaveBeenCalled();
  });

  it('FR-DISCH-005 step 3: a missing login location stops the chain before the POST', async () => {
    mockLocation.mockReturnValue(null);
    const { run } = setupDischarge();

    await expect(run(dischargeInput())).rejects.toThrow();
    expect(mockDischarge).not.toHaveBeenCalled();
  });

  it('BM-DISCH-12, DEF-DISCH-04: a double confirm while the chain runs posts exactly once', async () => {
    let release: () => void = () => undefined;
    mockDischarge.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve(admission);
        }),
    );
    const { rendered } = setupDischarge();

    act(() => {
      rendered.result.current.mutate(dischargeInput());
      rendered.result.current.mutate(dischargeInput());
    });
    await act(async () => {
      release();
      await Promise.resolve();
    });

    expect(mockDischarge).toHaveBeenCalledTimes(1);
  });
});
