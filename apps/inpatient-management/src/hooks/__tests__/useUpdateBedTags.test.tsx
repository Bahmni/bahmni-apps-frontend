import { assignBedTag, unassignBedTag } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { BedTag, BedTagMap, TagUpdateResult } from '../../types/bedTag';
import { useUpdateBedTags } from '../useUpdateBedTags';

// The request URLs and bodies of these services (the legacy ones, S-09) are proven once, at the lowest level, in
// packages/bahmni-services bedTagService.test.ts; here the service boundary receives the right arguments.
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  assignBedTag: jest.fn(),
  unassignBedTag: jest.fn(),
}));

const mockAssign = assignBedTag as jest.Mock;
const mockUnassign = unassignBedTag as jest.Mock;

const lost: BedTag = { id: 1, uuid: 'uuid-lost', name: 'Lost' };
const isolation: BedTag = { id: 2, uuid: 'uuid-isolation', name: 'Isolation' };
const strict: BedTag = { id: 3, uuid: 'uuid-strict', name: 'Strict Isolation' };
const lostMap: BedTagMap = { uuid: 'map-lost', bedTag: lost };
const isolationMap: BedTagMap = { uuid: 'map-isolation', bedTag: isolation };

const failure = (status: number) =>
  Object.assign(new Error('The server encountered an error.'), {
    cause: { isAxiosError: true, response: { status, data: undefined } },
  });

const setup = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { invalidate, wrapper };
};

const invalidatedKeys = (invalidate: jest.SpyInstance) =>
  invalidate.mock.calls.map(([filters]) => filters?.queryKey);

const input = (currentMaps: BedTagMap[], draft: BedTag[]) => ({
  wardUuid: 'w1',
  bedId: 5,
  currentMaps,
  draft,
});

afterEach(() => {
  mockAssign.mockReset();
  mockUnassign.mockReset();
});

describe('useUpdateBedTags', () => {
  it('BM-TAG-20: adding a tag assigns it to the bed id and sends no DELETE', async () => {
    mockAssign.mockResolvedValue({ uuid: 'map-new' });
    const { wrapper } = setup();
    const { result } = renderHook(() => useUpdateBedTags(), { wrapper });

    let outcome: TagUpdateResult | undefined;
    await act(async () => {
      outcome = await result.current.mutateAsync(
        input([lostMap, isolationMap], [lost, isolation, strict]),
      );
    });

    expect(mockAssign).toHaveBeenCalledTimes(1);
    expect(mockAssign).toHaveBeenCalledWith({ bedId: 5, bedTagId: 3 });
    expect(mockUnassign).not.toHaveBeenCalled();
    expect(outcome).toEqual({
      succeeded: [{ kind: 'add', tag: strict }],
      failed: [],
    });
  });

  it('BM-TAG-21: removing a tag deletes exactly its map and sends no POST', async () => {
    mockUnassign.mockResolvedValue(undefined);
    const { wrapper } = setup();
    const { result } = renderHook(() => useUpdateBedTags(), { wrapper });

    let outcome: TagUpdateResult | undefined;
    await act(async () => {
      outcome = await result.current.mutateAsync(
        input([lostMap, isolationMap], [isolation]),
      );
    });

    expect(mockUnassign).toHaveBeenCalledTimes(1);
    expect(mockUnassign).toHaveBeenCalledWith('map-lost');
    expect(mockAssign).not.toHaveBeenCalled();
    expect(outcome).toEqual({
      succeeded: [{ kind: 'remove', map: lostMap }],
      failed: [],
    });
  });

  it('BM-TAG-22, FR-TAG-010: removing one tag and adding another attempts both, and one failing request does not stop the other', async () => {
    mockAssign.mockRejectedValue(failure(500));
    mockUnassign.mockResolvedValue(undefined);
    const { wrapper } = setup();
    const { result } = renderHook(() => useUpdateBedTags(), { wrapper });

    let outcome: TagUpdateResult | undefined;
    await act(async () => {
      outcome = await result.current.mutateAsync(
        input([lostMap, isolationMap], [isolation, strict]),
      );
    });

    expect(mockUnassign).toHaveBeenCalledWith('map-lost');
    expect(mockAssign).toHaveBeenCalledWith({ bedId: 5, bedTagId: 3 });
    expect(outcome).toEqual({
      succeeded: [{ kind: 'remove', map: lostMap }],
      failed: [{ operation: { kind: 'add', tag: strict }, status: 500 }],
    });
  });

  it('DEF-TAG-04, BM-TAG-40: after an update of two tags exactly the ward and the room-list prefix are invalidated, once each', async () => {
    mockAssign.mockResolvedValue({ uuid: 'map-new' });
    mockUnassign.mockResolvedValue(undefined);
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useUpdateBedTags(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(input([lostMap], [isolation, strict]));
    });

    expect(invalidatedKeys(invalidate)).toEqual([
      ['inpatient', 'ward', 'w1'],
      ['inpatient', 'roomList'],
    ]);
  });

  it('FR-TAG-013: a mutation that fails before anything is sent still refetches the ward', async () => {
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useUpdateBedTags(), { wrapper });

    await act(async () => {
      await result.current
        .mutateAsync({
          ...input([], [strict]),
          currentMaps: null as unknown as BedTagMap[],
        })
        .catch(() => undefined);
    });

    expect(mockAssign).not.toHaveBeenCalled();
    expect(invalidatedKeys(invalidate)).toEqual([
      ['inpatient', 'ward', 'w1'],
      ['inpatient', 'roomList'],
    ]);
  });

  it('DEF-TAG-03, FR-TAG-014: an empty delta sends no request and invalidates nothing', async () => {
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useUpdateBedTags(), { wrapper });

    let outcome: TagUpdateResult | undefined;
    await act(async () => {
      outcome = await result.current.mutateAsync(input([lostMap], [lost]));
    });

    expect(outcome).toEqual({ succeeded: [], failed: [] });
    expect(mockAssign).not.toHaveBeenCalled();
    expect(mockUnassign).not.toHaveBeenCalled();
    expect(invalidate).not.toHaveBeenCalled();
  });
});
