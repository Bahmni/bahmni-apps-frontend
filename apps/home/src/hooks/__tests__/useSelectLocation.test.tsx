import {
  dispatchAuditEvent,
  getCurrentUser,
  HOME_ROUTE_PATH,
  MODULE_LABELS,
  saveUserLocation,
  setCookie,
  updateSessionLocation,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { queryClientConfig } from '../../config/tanstackQuery';
import { useSelectLocation } from '../useSelectLocation';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  updateSessionLocation: jest.fn(),
  setCookie: jest.fn(),
  getCurrentUser: jest.fn(),
  saveUserLocation: jest.fn(),
  dispatchAuditEvent: jest.fn(),
}));

const mockNavigate = jest.fn();

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: () => mockNavigate,
}));

const location = {
  name: 'Admissions',
  display: 'Admissions',
  uuid: 'loc-uuid',
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient(queryClientConfig)}>
    {children}
  </QueryClientProvider>
);

describe('useSelectLocation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (updateSessionLocation as jest.Mock).mockResolvedValue(undefined);
    (getCurrentUser as jest.Mock).mockResolvedValue({ uuid: 'user-uuid' });
    (saveUserLocation as jest.Mock).mockResolvedValue(undefined);
  });

  it('updates the session location before anything else', async () => {
    const { result } = renderHook(() => useSelectLocation('superman'), {
      wrapper,
    });

    act(() => result.current.selectLocation(location));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalled());
    expect(updateSessionLocation).toHaveBeenCalledWith('loc-uuid');
  });

  it('sets the login location cookie with the name and uuid', async () => {
    const { result } = renderHook(() => useSelectLocation('superman'), {
      wrapper,
    });

    act(() => result.current.selectLocation(location));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalled());
    expect(setCookie).toHaveBeenCalledWith(
      'bahmni.user.location',
      encodeURIComponent(
        JSON.stringify({ name: 'Admissions', uuid: 'loc-uuid' }),
      ),
    );
  });

  it('saves the user preference best-effort and still navigates when it fails', async () => {
    (saveUserLocation as jest.Mock).mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useSelectLocation('superman'), {
      wrapper,
    });

    act(() => result.current.selectLocation(location));

    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith(HOME_ROUTE_PATH, {
        replace: true,
      }),
    );
    expect(result.current.isError).toBe(false);
  });

  it('dispatches a success audit event and navigates home on success', async () => {
    const { result } = renderHook(() => useSelectLocation('superman'), {
      wrapper,
    });

    act(() => result.current.selectLocation(location));

    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith(HOME_ROUTE_PATH, {
        replace: true,
      }),
    );
    expect(dispatchAuditEvent).toHaveBeenCalledWith({
      eventType: 'USER_LOGIN_LOCATION_SUCCESS',
      module: MODULE_LABELS.LOGIN,
    });
  });

  it('keeps the selection and reports an error when updateSessionLocation fails, without navigating', async () => {
    (updateSessionLocation as jest.Mock).mockRejectedValue(
      new Error('Network Error'),
    );
    const { result } = renderHook(() => useSelectLocation('superman'), {
      wrapper,
    });

    act(() => result.current.selectLocation(location));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(setCookie).not.toHaveBeenCalled();
  });

  it('dispatches a failure audit event with the username when updateSessionLocation fails', async () => {
    (updateSessionLocation as jest.Mock).mockRejectedValue(
      new Error('Network Error'),
    );
    const { result } = renderHook(() => useSelectLocation('superman'), {
      wrapper,
    });

    act(() => result.current.selectLocation(location));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(dispatchAuditEvent).toHaveBeenCalledWith({
      eventType: 'USER_LOGIN_LOCATION_FAILED',
      messageParams: { userName: 'superman' },
      module: MODULE_LABELS.LOGIN,
    });
  });

  it('ignores a second selection while one is already in flight', async () => {
    let resolveUpdate: () => void = () => undefined;
    (updateSessionLocation as jest.Mock).mockReturnValue(
      new Promise<void>((resolve) => {
        resolveUpdate = resolve;
      }),
    );
    const { result } = renderHook(() => useSelectLocation('superman'), {
      wrapper,
    });

    act(() => result.current.selectLocation(location));
    await waitFor(() => expect(result.current.isSelecting).toBe(true));
    act(() => result.current.selectLocation(location));

    expect(updateSessionLocation).toHaveBeenCalledTimes(1);

    await act(async () => resolveUpdate());
  });
});
