import { assignBedTag, unassignBedTag } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { getTagEditInvalidationKeys } from '../../constants/queryKeys';
import { useAssignBedTag } from '../useAssignBedTag';
import { useUnassignBedTag } from '../useUnassignBedTag';

const mockAddNotification = jest.fn();

jest.mock('@bahmni/widgets', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
}));
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  assignBedTag: jest.fn(),
  unassignBedTag: jest.fn(),
}));

const mockAssign = assignBedTag as jest.Mock;
const mockUnassign = unassignBedTag as jest.Mock;

const failure = (status: number, data?: unknown) =>
  Object.assign(new Error('The server encountered an error.'), {
    cause: { isAxiosError: true, response: { status, data } },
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

afterEach(() => {
  mockAssign.mockReset();
  mockUnassign.mockReset();
  mockAddNotification.mockReset();
});

describe('bed tag mutations', () => {
  it('FR-DATA-038: a tag edit refetches the keys of its ward and the room lists, and nothing else', async () => {
    mockAssign.mockResolvedValue({ uuid: 'map-1' });
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useAssignBedTag('w1'), { wrapper });
    expect(result.current.isSuccess).toBe(false);

    void result.current.mutate({ bedId: 3, bedTagId: 2 });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockAssign).toHaveBeenCalledWith({ bedId: 3, bedTagId: 2 });
    expect(invalidatedKeys(invalidate)).toEqual(
      getTagEditInvalidationKeys('w1'),
    );
  });

  it('DEF-DATA-27 / BM-DATA-63: in a stale tab each operation reports its own failure and still refetches the ward', async () => {
    mockAssign.mockRejectedValue(
      failure(500, '<html>Internal Server Error</html>'),
    );
    mockUnassign.mockRejectedValue(
      failure(404, {
        error: { message: "Object with given uuid doesn't exist" },
      }),
    );
    const { invalidate, wrapper } = setup();
    const assign = renderHook(() => useAssignBedTag('w1'), { wrapper });
    const unassign = renderHook(() => useUnassignBedTag('w1'), { wrapper });
    expect(assign.result.current.isError).toBe(false);
    expect(unassign.result.current.isError).toBe(false);

    void assign.result.current.mutate({ bedId: 3, bedTagId: 2 });
    await waitFor(() => expect(assign.result.current.isError).toBe(true));
    void unassign.result.current.mutate({ bedTagMapUuid: 'map-1' });
    await waitFor(() => expect(unassign.result.current.isError).toBe(true));

    expect(mockUnassign).toHaveBeenCalledWith('map-1');
    const messages = mockAddNotification.mock.calls.map(([n]) => n.message);
    expect(messages).toHaveLength(2);
    expect(messages[0]).not.toContain('(');
    expect(messages[1]).toContain("(Object with given uuid doesn't exist)");
    expect(invalidatedKeys(invalidate)).toEqual([
      ...getTagEditInvalidationKeys('w1'),
      ...getTagEditInvalidationKeys('w1'),
    ]);
  });
});
