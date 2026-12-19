import { getUserLoginLocation } from '@bahmni/services';
import { useNotification } from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  ConfigProvider,
  inpatientConfig,
} from '../../pages/__tests__/bedPageFixtures';
import type { InpatientConfig } from '../../providers/inpatientConfig/models';
import { searchPatientsForQueues } from '../../services/patientSearch';
import { usePatientSearch } from '../usePatientSearch';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getUserLoginLocation: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useNotification: jest.fn(),
}));
jest.mock('../../services/patientSearch', () => ({
  searchPatientsForQueues: jest.fn(),
}));

const mockSearch = searchPatientsForQueues as jest.Mock;
const mockLoginLocation = getUserLoginLocation as jest.Mock;
const addNotification = jest.fn();

const setup = (config: Partial<InpatientConfig> = {}) =>
  renderHook(() => usePatientSearch(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={new QueryClient()}>
        <ConfigProvider config={inpatientConfig(config)}>
          {children}
        </ConfigProvider>
      </QueryClientProvider>
    ),
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockLoginLocation.mockReturnValue({ uuid: 'L1', name: 'Ward' });
  (useNotification as jest.Mock).mockReturnValue({ addNotification });
});

describe('usePatientSearch', () => {
  it('BM-QUEUE-44: a second submit while the first search is in flight sends no second request', async () => {
    let finish: (rows: Array<Record<string, unknown>>) => void = () =>
      undefined;
    mockSearch.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { result } = setup();

    act(() => {
      result.current.search('x');
      result.current.search('x');
    });
    await waitFor(() => expect(result.current.isPending).toBe(true));
    act(() => {
      result.current.search('x');
    });
    expect(mockSearch).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish([]);
    });
    await waitFor(() => expect(result.current.isPending).toBe(false));
  });

  it('BM-QUEUE-40: the filter-out pair of app.json reaches the search and the mapped rows are exposed', async () => {
    mockSearch.mockResolvedValue([
      {
        uuid: 'P1',
        identifier: 'ABC200002',
        givenName: 'Ann',
        familyName: 'One',
      },
    ]);
    const { result } = setup({
      filterOutAttributeForAllSearch: [
        { attrName: 'unknownPatient', attrValue: 'true' },
      ],
    });

    act(() => {
      result.current.search('Ann');
    });

    await waitFor(() => expect(result.current.rows).toHaveLength(1));
    expect(mockSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        filterOut: { attrName: 'unknownPatient', attrValue: 'true' },
      }),
    );
    expect(result.current.rows[0]).toMatchObject({
      uuid: 'P1',
      name: 'Ann One',
    });
  });

  it('BM-QUEUE-41: a failing search raises one error notification with the localized title and message', async () => {
    mockSearch.mockRejectedValue(new Error('server'));
    const { result } = setup();

    act(() => {
      result.current.search('Ann');
    });

    await waitFor(() => expect(addNotification).toHaveBeenCalledTimes(1));
    expect(addNotification).toHaveBeenCalledWith({
      type: 'error',
      title: 'Search error',
      message: 'Patient search failed.',
    });
    expect(result.current.rows).toEqual([]);
  });

  it('FR-QUEUE-021: without the login location cookie no request is made and the search error is raised', async () => {
    mockLoginLocation.mockImplementation(() => {
      throw new Error('cookie missing');
    });
    const { result } = setup();

    act(() => {
      result.current.search('Ann');
    });

    await waitFor(() => expect(addNotification).toHaveBeenCalledTimes(1));
    expect(mockSearch).not.toHaveBeenCalled();
  });
});
