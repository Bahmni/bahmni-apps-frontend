import {
  login,
  LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
  saveUserDefaultLocale,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { queryClientConfig } from '../../config/tanstackQuery';
import { useLogin } from '../useLogin';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  login: jest.fn(),
  saveUserDefaultLocale: jest.fn(),
}));

const credentials = { username: 'superman', password: 'Admin123' };

const mockNavigate = jest.fn();

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: () => mockNavigate,
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient(queryClientConfig)}>
    <MemoryRouter initialEntries={['/login']}>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe('useLogin', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (saveUserDefaultLocale as jest.Mock).mockResolvedValue(undefined);
  });

  it('has no error and is idle before a login is attempted', () => {
    const { result } = renderHook(() => useLogin(), { wrapper });

    expect(result.current.error).toBeNull();
    expect(result.current.isLoggingIn).toBe(false);
  });

  it('sends the credentials and reports logging in while the request is pending', async () => {
    let resolveLogin: (value: unknown) => void = () => undefined;
    (login as jest.Mock).mockReturnValue(
      new Promise((resolve) => {
        resolveLogin = resolve;
      }),
    );
    const { result } = renderHook(() => useLogin(), { wrapper });

    act(() => result.current.login(credentials));

    await waitFor(() => expect(result.current.isLoggingIn).toBe(true));
    expect(login).toHaveBeenCalledWith(credentials);

    await act(async () => resolveLogin({ authenticated: true }));
  });

  it('goes to the dashboard on success, replacing the login page in the history', async () => {
    (login as jest.Mock).mockResolvedValue({ authenticated: true });
    const { result } = renderHook(() => useLogin(), { wrapper });

    act(() => result.current.login(credentials));

    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true }),
    );
  });

  it('saves the language it logged in with as the user default locale', async () => {
    (login as jest.Mock).mockResolvedValue({ authenticated: true });
    const { result } = renderHook(() => useLogin(), { wrapper });

    act(() => result.current.login(credentials));

    await waitFor(() =>
      expect(saveUserDefaultLocale).toHaveBeenCalledWith('en'),
    );
  });

  it('still goes to the dashboard when saving the locale fails', async () => {
    (login as jest.Mock).mockResolvedValue({ authenticated: true });
    (saveUserDefaultLocale as jest.Mock).mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useLogin(), { wrapper });

    act(() => result.current.login(credentials));

    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true }),
    );
    expect(result.current.error).toBeNull();
  });

  it('does not navigate when the login fails', async () => {
    (login as jest.Mock).mockRejectedValue(
      new Error(LOGIN_INVALID_CREDENTIALS_ERROR_KEY),
    );
    const { result } = renderHook(() => useLogin(), { wrapper });

    act(() => result.current.login(credentials));

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('keeps reporting logging in after success, until the page navigates away', async () => {
    (login as jest.Mock).mockResolvedValue({ authenticated: true });
    const { result } = renderHook(() => useLogin(), { wrapper });

    act(() => result.current.login(credentials));

    await waitFor(() => expect(login).toHaveBeenCalled());
    await waitFor(() => expect(result.current.isLoggingIn).toBe(true));
    expect(result.current.error).toBeNull();
  });

  it('reports invalidCredentials for the invalid-credentials error', async () => {
    (login as jest.Mock).mockRejectedValue(
      new Error(LOGIN_INVALID_CREDENTIALS_ERROR_KEY),
    );
    const { result } = renderHook(() => useLogin(), { wrapper });

    act(() => result.current.login(credentials));

    await waitFor(() =>
      expect(result.current.error).toBe('invalidCredentials'),
    );
    expect(result.current.isLoggingIn).toBe(false);
  });

  it.each([
    ['a server error', new Error('Request failed with status code 500')],
    ['a non-Error rejection', 'boom'],
  ])('reports a generic error for %s', async (_, failure) => {
    (login as jest.Mock).mockRejectedValue(failure);
    const { result } = renderHook(() => useLogin(), { wrapper });

    act(() => result.current.login(credentials));

    await waitFor(() => expect(result.current.error).toBe('generic'));
  });

  it('counts each failed attempt, even when the error stays the same', async () => {
    (login as jest.Mock).mockRejectedValue(
      new Error(LOGIN_INVALID_CREDENTIALS_ERROR_KEY),
    );
    const { result } = renderHook(() => useLogin(), { wrapper });
    expect(result.current.failedAttempts).toBe(0);

    act(() => result.current.login(credentials));
    await waitFor(() => expect(result.current.failedAttempts).toBe(1));

    act(() => result.current.login(credentials));
    await waitFor(() => expect(result.current.failedAttempts).toBe(2));
    expect(result.current.error).toBe('invalidCredentials');
  });

  it('does not count a successful login as a failed attempt', async () => {
    (login as jest.Mock).mockResolvedValue({ authenticated: true });
    const { result } = renderHook(() => useLogin(), { wrapper });

    act(() => result.current.login(credentials));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalled());
    expect(result.current.failedAttempts).toBe(0);
  });

  it('clears the previous error when another attempt starts', async () => {
    (login as jest.Mock)
      .mockRejectedValueOnce(new Error(LOGIN_INVALID_CREDENTIALS_ERROR_KEY))
      .mockReturnValueOnce(new Promise(() => undefined));
    const { result } = renderHook(() => useLogin(), { wrapper });

    act(() => result.current.login(credentials));
    await waitFor(() =>
      expect(result.current.error).toBe('invalidCredentials'),
    );

    act(() => result.current.login(credentials));

    await waitFor(() => expect(result.current.error).toBeNull());
    expect(result.current.isLoggingIn).toBe(true);
  });
});
