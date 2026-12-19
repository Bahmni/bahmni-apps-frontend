import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import { INPATIENT_ROUTES } from '../../constants/routes';
import { toAppPath } from '../../domain/navigation';
import type { QueueDefinition } from '../../services/queue';
import { useQueueSelection } from '../useQueueSelection';

const QUEUES = toAppPath(INPATIENT_ROUTES.queues);
const FIRST = 'bahmni.adt.patients.search.patientsToAdmit';
const SECOND = 'bahmni.adt.patients.search.patientsAdmitted';
const THIRD = 'bahmni.adt.patients.search.patientsToDischarge';

const visible: QueueDefinition[] = [FIRST, SECOND, THIRD].map((id) => ({ id }));

const useProbe = (queues: QueueDefinition[]) => ({
  selection: useQueueSelection(queues),
  location: useLocation(),
  navigate: useNavigate(),
});

const setup = (entries: string[], queues: QueueDefinition[] = visible) =>
  renderHook(() => useProbe(queues), {
    initialProps: undefined,
    wrapper: ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
        {children}
      </MemoryRouter>
    ),
  });

beforeEach(() => globalThis.sessionStorage.clear());
afterEach(() => jest.restoreAllMocks());

describe('useQueueSelection', () => {
  it('BM-QUEUE-01: with no queue param the first visible queue is written to the URL', () => {
    const { result } = setup([QUEUES]);

    expect(result.current.selection.selectedId).toBe(FIRST);
    expect(result.current.location.search).toBe(`?queue=${FIRST}`);
  });

  it('BM-QUEUE-56: the default write and select() replace history entries, so one Back leaves the page', () => {
    const { result } = setup(['/before', QUEUES]);

    act(() => result.current.selection.select(SECOND));
    act(() => result.current.selection.select(THIRD));
    expect(result.current.location.search).toBe(`?queue=${THIRD}`);

    act(() => result.current.navigate(-1));
    expect(result.current.location.pathname).toBe('/before');
  });

  it('BM-QUEUE-09: select() remembers the queue and a later visit without a queue param restores it in the URL', () => {
    const first = setup([QUEUES]);
    act(() => first.result.current.selection.select(THIRD));

    const returning = setup([QUEUES]);

    expect(returning.result.current.selection.selectedId).toBe(THIRD);
    expect(returning.result.current.location.search).toBe(`?queue=${THIRD}`);
  });

  it('BM-QUEUE-09: with sessionStorage throwing, selection still works and falls back to the first queue', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });

    const { result } = setup([QUEUES]);
    expect(result.current.selection.selectedId).toBe(FIRST);

    act(() => result.current.selection.select(SECOND));
    expect(result.current.selection.selectedId).toBe(SECOND);
    expect(result.current.location.search).toBe(`?queue=${SECOND}`);
  });

  it('FR-QUEUE-001: while no queue is visible nothing is selected and the URL is not written', () => {
    const { result } = setup([QUEUES], []);

    expect(result.current.selection.selectedId).toBeUndefined();
    expect(result.current.location.search).toBe('');
  });
});
