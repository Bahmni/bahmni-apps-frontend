import {
  login,
  LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
  saveUserDefaultLocale,
  useTranslation,
  type LoginCredentials,
} from '@bahmni/services';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';

export type LoginError = 'invalidCredentials' | 'generic';

/**
 * Logs in and goes to the home dashboard on success. Invalid credentials are
 * told apart from every other failure so the form can react to each.
 */
export const useLogin = () => {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const [failedAttempts, setFailedAttempts] = useState(0);
  const mutation = useMutation({
    mutationFn: (credentials: LoginCredentials) => login(credentials),
    onSuccess: () => {
      // In the background: a slow or failed save must not hold up the login.
      saveUserDefaultLocale(i18n.language).catch(() => undefined);
      // Replace, so Back from the dashboard does not return to the login page.
      navigate('/', { replace: true });
    },
    onError: () => setFailedAttempts((count) => count + 1),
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
    // `error` repeats its value when the same kind of failure happens twice in
    // a row, so this tells the form that a new attempt has failed.
    failedAttempts,
  };
};
