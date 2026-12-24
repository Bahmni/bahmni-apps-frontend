import { getAdmissionLocationDetail, getBedById } from '@bahmni/services';
import { QueryClient } from '@tanstack/react-query';
import {
  toBedResponse,
  toDetailResponse,
} from '../../domain/__tests__/apiFixtures';
import { layoutItem } from '../../domain/__tests__/factories';
import { bedDetails } from '../../pages/__tests__/bedPageServices';
import type { BedStatus } from '../../types/ward';
import {
  checkTargetBedFree,
  hasSecondPatient,
  readBedFresh,
} from '../adtBedGuards';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getBedById: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
}));

const mockGetBed = getBedById as jest.Mock;
const mockGetWard = getAdmissionLocationDetail as jest.Mock;

const PATIENT = {
  uuid: 'P9',
  identifier: 'ABC200009',
  name: 'ZZ Nine',
  gender: 'F',
  age: 30,
};

const newClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

const arrange = (patients: (typeof PATIENT)[], layoutStatus: BedStatus) => {
  mockGetBed.mockResolvedValue(toBedResponse(bedDetails(7, { patients })));
  mockGetWard.mockResolvedValue(
    toDetailResponse({
      uuid: 'W-GEN',
      name: 'General Ward',
      totalBeds: 1,
      occupiedBeds: layoutStatus === 'OCCUPIED' ? 1 : 0,
      bedLayouts: [
        layoutItem({ bedId: 7, bedNumber: 'G7', status: layoutStatus }),
      ],
    }),
  );
};

beforeEach(() => jest.clearAllMocks());

describe('readBedFresh', () => {
  it('reads the bed again on every call (staleTime 0), not from the cache', async () => {
    const client = newClient();
    mockGetBed.mockResolvedValue(toBedResponse(bedDetails(7)));

    await readBedFresh(client, 7);
    await readBedFresh(client, 7);

    expect(mockGetBed).toHaveBeenCalledTimes(2);
  });
});

describe('checkTargetBedFree', () => {
  it('FR-ADMIT-012: a free bed with an AVAILABLE layout status returns null, so the chain goes on', async () => {
    arrange([], 'AVAILABLE');

    await expect(
      checkTargetBedFree(newClient(), { bedId: 7, wardUuid: 'W-GEN' }),
    ).resolves.toBeNull();
  });

  it('FR-ADMIT-012, FR-XFER-004: a bed that has a patient is blocked and names the occupant', async () => {
    arrange([PATIENT], 'AVAILABLE');

    const blocked = await checkTargetBedFree(newClient(), {
      bedId: 7,
      wardUuid: 'W-GEN',
    });

    expect(blocked).not.toBeNull();
    expect(blocked?.occupantIdentifier).toContain('ABC200009');
  });

  it('FR-ADMIT-012: a bed whose layout says OCCUPIED is blocked even when the bed read shows no patient', async () => {
    arrange([], 'OCCUPIED');

    await expect(
      checkTargetBedFree(newClient(), { bedId: 7, wardUuid: 'W-GEN' }),
    ).resolves.toEqual({ occupantIdentifier: null });
  });

  it('reads the bed and the ward layout together, both fresh', async () => {
    arrange([], 'AVAILABLE');

    await checkTargetBedFree(newClient(), { bedId: 7, wardUuid: 'W-GEN' });

    expect(mockGetBed).toHaveBeenCalledWith(7);
    expect(mockGetWard).toHaveBeenCalledWith('W-GEN');
  });

  it('a failed read rejects, so the chain stops before any write', async () => {
    mockGetBed.mockRejectedValue(new Error('boom'));
    mockGetWard.mockResolvedValue(
      toDetailResponse({
        uuid: 'W-GEN',
        name: 'General Ward',
        totalBeds: 0,
        occupiedBeds: 0,
        bedLayouts: [],
      }),
    );

    await expect(
      checkTargetBedFree(newClient(), { bedId: 7, wardUuid: 'W-GEN' }),
    ).rejects.toThrow('boom');
  });
});

describe('hasSecondPatient', () => {
  it('DEF-ADMIT-10: another patient on the bed after the write is a conflict', async () => {
    mockGetBed.mockResolvedValue(
      toBedResponse(bedDetails(7, { patients: [PATIENT] })),
    );

    await expect(hasSecondPatient(newClient(), 7, 'P1')).resolves.toBe(true);
  });

  it('only the admitted patient on the bed is no conflict', async () => {
    mockGetBed.mockResolvedValue(
      toBedResponse(bedDetails(7, { patients: [PATIENT] })),
    );

    await expect(hasSecondPatient(newClient(), 7, 'P9')).resolves.toBe(false);
  });

  it('DEF-ADMIT-10: an unreadable bed is not a conflict', async () => {
    mockGetBed.mockRejectedValue(new Error('boom'));

    await expect(hasSecondPatient(newClient(), 7, 'P1')).resolves.toBe(false);
  });
});
