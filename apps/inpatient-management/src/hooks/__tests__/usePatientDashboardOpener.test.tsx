import { getOpenVisitsByPatient } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useInpatientConfig } from '../../providers/inpatientConfig';
import { INPATIENT_CONFIG_DEFAULTS } from '../../providers/inpatientConfig/constants';
import { usePatientDashboardOpener } from '../usePatientDashboardOpener';
import { useVisitLocation } from '../useVisitLocation';

const mockAddNotification = jest.fn();
const mockOpen = jest.fn();
const mockScrollTo = jest.fn();

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useNotification: () => ({ addNotification: mockAddNotification }),
}));
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getOpenVisitsByPatient: jest.fn(),
}));
jest.mock('../useVisitLocation');
jest.mock('../../providers/inpatientConfig', () => ({
  ...jest.requireActual('../../providers/inpatientConfig'),
  useInpatientConfig: jest.fn(),
}));

const mockVisits = getOpenVisitsByPatient as jest.Mock;
const mockVisitLocation = useVisitLocation as jest.Mock;
const mockConfig = useInpatientConfig as jest.Mock;

const visit = (uuid: string, locationUuid: string | null) => ({
  uuid,
  visitType: { name: 'IPD' },
  startDatetime: null,
  stopDatetime: null,
  location: locationUuid === null ? null : { uuid: locationUuid },
});

interface LocationStateOverrides {
  data?: { uuid: string };
  isSuccess?: boolean;
  isPending?: boolean;
  isError?: boolean;
  refetch?: jest.Mock;
}

const locationState = (overrides: LocationStateOverrides = {}) => ({
  data: { uuid: 'VL1' },
  isSuccess: true,
  isPending: false,
  isError: false,
  refetch: jest.fn(() => Promise.resolve({ data: { uuid: 'VL1' } })),
  ...overrides,
});

let client: QueryClient;

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

const setup = (patientUuid: string | undefined) => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => usePatientDashboardOpener(patientUuid), { wrapper });
};

const cachedVisits = () =>
  waitFor(() =>
    expect(client.getQueryData(['inpatient', 'visits', 'p1'])).toBeDefined(),
  );

beforeEach(() => {
  mockOpen.mockReset();
  mockScrollTo.mockReset();
  mockAddNotification.mockReset();
  mockVisits.mockReset();
  mockVisitLocation.mockReset();
  mockConfig.mockReturnValue({
    inpatientConfig: { ...INPATIENT_CONFIG_DEFAULTS },
  });
  mockOpen.mockReturnValue(null);
  Object.defineProperty(globalThis, 'open', {
    value: mockOpen,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(globalThis, 'scrollTo', {
    value: mockScrollTo,
    writable: true,
    configurable: true,
  });
});

describe('usePatientDashboardOpener', () => {
  it('FR-LINK-008, BM-LINK-08: no patient context means no callback', () => {
    mockVisitLocation.mockReturnValue(locationState());

    const { result } = setup(undefined);

    expect(result.current).toBeUndefined();
    expect(mockVisits).not.toHaveBeenCalled();
  });

  it('DEF-LINK-02, DEF-LINK-09, BM-LINK-02, BM-LINK-16: a cached lookup opens the resolved url synchronously, with noopener,noreferrer and no scroll', async () => {
    mockVisitLocation.mockReturnValue(locationState());
    mockVisits.mockResolvedValue([visit('V1', 'VL1')]);
    const { result } = setup('p1');
    await cachedVisits();

    act(() => {
      result.current?.();
      expect(mockOpen).toHaveBeenCalledTimes(1);
    });

    expect(mockOpen).toHaveBeenCalledWith(
      expect.stringContaining('/visit/V1/dashboard'),
      '_blank',
      'noopener,noreferrer',
    );
    expect(mockScrollTo).not.toHaveBeenCalled();
    expect(mockAddNotification).not.toHaveBeenCalled();
  });

  it('BM-LINK-11: an empty configured value falls back to the legacy default url', async () => {
    mockConfig.mockReturnValue({
      inpatientConfig: { ...INPATIENT_CONFIG_DEFAULTS, patientForwardUrl: '' },
    });
    mockVisitLocation.mockReturnValue(locationState());
    mockVisits.mockResolvedValue([visit('V1', 'VL1')]);
    const { result } = setup('p1');
    await cachedVisits();

    act(() => result.current?.());

    expect(mockOpen).toHaveBeenCalledWith(
      expect.stringContaining(
        '/bahmni/bedmanagement/#/patient/p1/visit/V1/dashboard',
      ),
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('DEF-LINK-03, BM-LINK-04: no visit at the visit location opens nothing and explains it', async () => {
    mockVisitLocation.mockReturnValue(locationState());
    mockVisits.mockResolvedValue([visit('V1', 'OTHER')]);
    const { result } = setup('p1');
    await cachedVisits();

    act(() => result.current?.());

    expect(mockOpen).not.toHaveBeenCalled();
    expect(mockAddNotification).toHaveBeenCalledTimes(1);
    expect(mockAddNotification).toHaveBeenCalledWith({
      type: 'error',
      title: 'Patient dashboard',
      message: 'The patient has no active visit at this location.',
    });
  });

  it('BM-LINK-14: an unsafe configured url opens nothing and explains it', async () => {
    mockConfig.mockReturnValue({
      inpatientConfig: {
        ...INPATIENT_CONFIG_DEFAULTS,
        patientForwardUrl: 'javascript:void(0)',
      },
    });
    mockVisitLocation.mockReturnValue(locationState());
    mockVisits.mockResolvedValue([visit('V1', 'VL1')]);
    const { result } = setup('p1');
    await cachedVisits();

    act(() => result.current?.());

    expect(mockOpen).not.toHaveBeenCalled();
    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'The configured patient dashboard link is not valid.',
      }),
    );
  });

  it('BM-LINK-06: a lookup still running at click time is awaited and then opens', async () => {
    mockVisitLocation.mockReturnValue(locationState());
    let resolveVisits: (visits: unknown[]) => void = () => undefined;
    mockVisits.mockReturnValue(
      new Promise((resolve) => {
        resolveVisits = resolve;
      }),
    );
    const { result } = setup('p1');

    act(() => result.current?.());
    expect(mockOpen).not.toHaveBeenCalled();

    await act(async () => resolveVisits([visit('V1', 'VL1')]));

    await waitFor(() => expect(mockOpen).toHaveBeenCalledTimes(1));
    expect(mockOpen).toHaveBeenCalledWith(
      expect.stringContaining('/visit/V1/dashboard'),
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('DEF-LINK-05, BM-LINK-06: a failed lookup explains it, opens nothing and lets the next click retry', async () => {
    mockVisitLocation.mockReturnValue(locationState());
    mockVisits
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce([visit('V1', 'VL1')]);
    const { result } = setup('p1');

    await act(async () => result.current?.());

    expect(mockOpen).not.toHaveBeenCalled();
    expect(mockAddNotification).toHaveBeenCalledWith({
      type: 'error',
      title: 'Patient dashboard',
      message: "Could not find the patient's active visit.",
    });

    await act(async () => result.current?.());

    expect(mockOpen).toHaveBeenCalledTimes(1);
    expect(mockVisits).toHaveBeenCalledTimes(2);
  });

  it('FR-LINK-003, BM-LINK-06, BM-LINK-07: a click while the visit location is pending or failed refetches it and then opens', async () => {
    const refetch = jest.fn(() => Promise.resolve({ data: { uuid: 'VL1' } }));
    mockVisitLocation.mockReturnValue(
      locationState({
        data: undefined,
        isSuccess: false,
        isPending: true,
        isError: true,
        refetch,
      }),
    );
    mockVisits.mockResolvedValue([visit('V1', 'VL1')]);
    const { result } = setup('p1');

    await act(async () => result.current?.());

    expect(refetch).toHaveBeenCalled();
    expect(mockOpen).toHaveBeenCalledWith(
      expect.stringContaining('/patient/p1/visit/V1/dashboard'),
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('DEF-LINK-05, BM-LINK-07, BM-LINK-19: a visit location that resolves empty is a lookup error and fetches no visits', async () => {
    const refetch = jest.fn(() => Promise.resolve({ data: undefined }));
    mockVisitLocation.mockReturnValue(
      locationState({
        data: undefined,
        isSuccess: false,
        isPending: true,
        refetch,
      }),
    );
    const { result } = setup('p1');

    await act(async () => result.current?.());

    expect(mockVisits).not.toHaveBeenCalled();
    expect(mockOpen).not.toHaveBeenCalled();
    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Could not find the patient's active visit.",
      }),
    );
  });

  it('FR-LINK-007, BM-LINK-15: a configured url with an unresolved token is reported as an invalid link', async () => {
    mockConfig.mockReturnValue({
      inpatientConfig: {
        ...INPATIENT_CONFIG_DEFAULTS,
        patientForwardUrl: '/bahmni/adt/#/encounter/{{encounterUuid}}',
      },
    });
    mockVisitLocation.mockReturnValue(locationState());
    mockVisits.mockResolvedValue([visit('V1', 'VL1')]);
    const { result } = setup('p1');
    await cachedVisits();

    act(() => result.current?.());

    expect(mockOpen).not.toHaveBeenCalled();
    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'The configured patient dashboard link is not valid.',
      }),
    );
  });
});
