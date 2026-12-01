import {
  login,
  LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
  type LoginCredentials,
} from '@bahmni/services';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import type { LoginError } from '../components/LoginPage/LoginForm';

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
    login: mutation.mutate,
    // Stays true after success until the navigation unmounts the page, so the
    // form does not reappear in between.
    isLoggingIn: mutation.isPending || mutation.isSuccess,
    error,
  };
};
