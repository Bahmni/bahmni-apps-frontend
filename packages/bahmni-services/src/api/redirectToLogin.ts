import { LOGIN_REDIRECT_PATH } from './constants';

/**
 * Sends the browser to the login page without leaving the current (protected)
 * page in the history stack, so Back cannot return to it.
 */
export const redirectToLogin = (): void => {
  globalThis.location.replace(LOGIN_REDIRECT_PATH);
};
