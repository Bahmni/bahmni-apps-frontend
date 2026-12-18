import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { assignBedToPatient } from '../../services/bed';
import { getAdtInvalidationKeys } from '../../services/queryKeys';
import { useAssignBed } from '../useAssignBed';

const mockAddNotification = jest.fn();

jest.mock('@bahmni/widgets', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
}));
jest.mock('../../services/bed', () => ({ assignBedToPatient: jest.fn() }));

const mockAssign = assignBedToPatient as jest.Mock;

const variables = { bedId: 3, patientUuid: 'p1', encounterUuid: 'e1' };

const setup = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const setQueryData = jest.spyOn(client, 'setQueryData');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { invalidate, setQueryData, wrapper };
};

const invalidatedKeys = (invalidate: jest.SpyInstance) =>
  invalidate.mock.calls.map(([filters]) => filters?.queryKey);

afterEach(() => {
  mockAssign.mockReset();
  mockAddNotification.mockReset();
});

describe('useAssignBed', () => {
  it('DEF-DATA-09 / DEF-DATA-24 / BM-DATA-28: a successful assignment invalidates the ADT key set of the bed, its ward (also the physical location a ward-mapped bed sits on) and room, and patches no cache by hand', async () => {
    mockAssign.mockResolvedValue({
      bedId: 3,
      wardUuid: 'w1',
      physicalLocationUuid: 'E',
      roomName: 'R1',
      patients: [],
    });
    const { invalidate, setQueryData, wrapper } = setup();
    const { result } = renderHook(() => useAssignBed(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(variables);
    });

    expect(mockAssign).toHaveBeenCalledWith(variables);
    expect(invalidatedKeys(invalidate)).toEqual(
      getAdtInvalidationKeys({
        patientUuid: 'p1',
        wardUuids: ['w1', 'E'],
        bedIds: [3],
        roomNames: ['R1'],
      }),
    );
    expect(setQueryData).not.toHaveBeenCalled();
  });

  it('BM-DATA-28: a response without a ward or room invalidates the whole ward and room-list prefixes', async () => {
    mockAssign.mockResolvedValue({
      bedId: 3,
      wardUuid: null,
      physicalLocationUuid: null,
      roomName: null,
      patients: [],
    });
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useAssignBed(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(variables);
    });

    expect(invalidatedKeys(invalidate)).toEqual(
      getAdtInvalidationKeys({
        patientUuid: 'p1',
        wardUuids: [null, null],
        bedIds: [3],
      }),
    );
  });

  it('BM-DATA-29: a failure resets the pending flag, raises one localized notification with the server text and touches no cache', async () => {
    mockAssign.mockRejectedValue(
      Object.assign(new Error('The server encountered an error.'), {
        cause: {
          isAxiosError: true,
          response: {
            status: 500,
            data: {
              error: { message: 'Bed 3 is taken' },
            },
          },
        },
      }),
    );
    const { invalidate, setQueryData, wrapper } = setup();
    const { result } = renderHook(() => useAssignBed(), { wrapper });
    // TanStack re-renders only for the result fields that were read: read them before the mutation starts.
    expect(result.current.isPending).toBe(false);
    expect(result.current.isError).toBe(false);

    void result.current.mutate(variables);
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.isPending).toBe(false);
    expect(mockAddNotification).toHaveBeenCalledTimes(1);
    expect(mockAddNotification).toHaveBeenCalledWith({
      type: 'error',
      title: 'Request failed',
      message:
        'The server could not complete the request. Please try again. (Bed 3 is taken)',
    });
    expect(invalidate).not.toHaveBeenCalled();
    expect(setQueryData).not.toHaveBeenCalled();
  });

  it('BM-DATA-50: the hook is pending while a request runs and two direct mutate calls run two mutations', async () => {
    let finish: (bed: unknown) => void = () => undefined;
    mockAssign.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { wrapper } = setup();
    const { result } = renderHook(() => useAssignBed(), { wrapper });
    expect(result.current.isPending).toBe(false);

    void result.current.mutate(variables);
    await waitFor(() => expect(result.current.isPending).toBe(true));
    void result.current.mutate(variables);

    await waitFor(() => expect(mockAssign).toHaveBeenCalledTimes(2));
    await act(async () => finish({ bedId: 3, patients: [] }));
    await waitFor(() => expect(result.current.isPending).toBe(false));
  });
});
