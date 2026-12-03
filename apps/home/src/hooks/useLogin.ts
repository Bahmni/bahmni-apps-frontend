import {
  login,
  LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
  type LoginCredentials,
} from '@bahmni/services';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

export type LoginError = 'invalidCredentials' | 'generic';

/**
 * Logs in and goes to the home dashboard on success. Invalid credentials are
 * told apart from every other failure so the form can react to each.
 */
export const useLogin = () => {
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: (credentials: LoginCredentials) => login(credentials),
    // Replace, so Back from the dashboard does not return to the login page.
    onSuccess: () => navigate('/', { replace: true }),
  });

  let error: LoginError | null = null;
  if (mutation.isError) {
    error =
      mutation.error instanceof Error &&
      mutation.error.message === LOGIN_INVALID_CREDENTIALS_ERROR_KEY
        ? 'invalidCredentials'
        : 'generic';
  }

  return {
    // A second submit while one is in flight (double-click, Enter autorepeat)
    // would start a concurrent login.
    login: (credentials: LoginCredentials) => {
      if (!mutation.isPending) {
        mutation.mutate(credentials);
      }
    },
    // Stays true after success until the navigation unmounts the page, so the
    // form does not reappear in between.
    isLoggingIn: mutation.isPending || mutation.isSuccess,
    error,
  };
};
