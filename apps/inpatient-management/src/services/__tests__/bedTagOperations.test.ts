import { assignBedTag, unassignBedTag } from '@bahmni/services';
import type { BedTag, BedTagMap } from '../../types/bedTag';
import { runTagOperations } from '../bedTagOperations';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  assignBedTag: jest.fn(),
  unassignBedTag: jest.fn(),
}));

const mockAssign = assignBedTag as jest.Mock;
const mockUnassign = unassignBedTag as jest.Mock;

const tag = (id: number, name: string): BedTag => ({
  id,
  uuid: `tag-${id}`,
  name,
});
const map = (id: number, name: string): BedTagMap => ({
  uuid: `map-${id}`,
  bedTag: tag(id, name),
});

const LOST = tag(1, 'Lost');
const ISOLATION = tag(2, 'Isolation');
const OXYGEN = tag(3, 'Oxygen');

/** A rejection as the shared API client rethrows it: an Error whose `cause` is the Axios error. */
const failedRequest = (status: number): Error =>
  Object.assign(new Error('Request failed'), {
    cause: Object.assign(new Error('Request failed'), {
      isAxiosError: true,
      response: { status, data: undefined },
    }),
  });

const input = (currentMaps: BedTagMap[], draft: BedTag[]) => ({
  wardUuid: 'W-GEN',
  bedId: 5,
  currentMaps,
  draft,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockAssign.mockResolvedValue(undefined);
  mockUnassign.mockResolvedValue(undefined);
});

describe('runTagOperations', () => {
  it('FR-TAG-010: removes the maps of dropped tags and assigns the added tags, and reports each as succeeded', async () => {
    const lostMap = map(1, 'Lost');

    const result = await runTagOperations(input([lostMap], [ISOLATION]));

    expect(mockUnassign).toHaveBeenCalledWith('map-1');
    expect(mockAssign).toHaveBeenCalledWith({ bedId: 5, bedTagId: 2 });
    expect(result.failed).toEqual([]);
    expect(result.succeeded).toEqual([
      { kind: 'remove', map: lostMap },
      { kind: 'add', tag: ISOLATION },
    ]);
  });

  it('FR-TAG-010: with no change in the draft it sends nothing', async () => {
    const result = await runTagOperations(input([map(1, 'Lost')], [LOST]));

    expect(mockAssign).not.toHaveBeenCalled();
    expect(mockUnassign).not.toHaveBeenCalled();
    expect(result).toEqual({ succeeded: [], failed: [] });
  });

  it('FR-TAG-010: one rejection does not abort the others; it is returned with its HTTP status, never thrown', async () => {
    mockAssign.mockImplementation(({ bedTagId }: { bedTagId: number }) =>
      bedTagId === 2 ? Promise.reject(failedRequest(500)) : Promise.resolve(),
    );

    const result = await runTagOperations(input([], [ISOLATION, OXYGEN]));

    expect(mockAssign).toHaveBeenCalledTimes(2);
    expect(result.succeeded).toEqual([{ kind: 'add', tag: OXYGEN }]);
    expect(result.failed).toEqual([
      { operation: { kind: 'add', tag: ISOLATION }, status: 500 },
    ]);
  });

  it('FR-TAG-012: a 403 is reported with status 403 so the caller can show the permission message', async () => {
    mockUnassign.mockRejectedValue(failedRequest(403));

    const result = await runTagOperations(input([map(1, 'Lost')], []));

    expect(result.succeeded).toEqual([]);
    expect(result.failed).toEqual([
      { operation: { kind: 'remove', map: map(1, 'Lost') }, status: 403 },
    ]);
  });

  it('removes first and adds second, one request per map and per tag, even for a tag with several maps', async () => {
    const result = await runTagOperations(
      input([map(1, 'Lost'), { uuid: 'map-9', bedTag: LOST }], [OXYGEN]),
    );

    expect(mockUnassign.mock.calls.map(([uuid]) => uuid)).toEqual([
      'map-1',
      'map-9',
    ]);
    expect(mockAssign).toHaveBeenCalledTimes(1);
    expect(result.succeeded.map((operation) => operation.kind)).toEqual([
      'remove',
      'remove',
      'add',
    ]);
  });
});
