import {
  getDefaultDateFormat,
  DEFAULT_DATE_FORMAT_STORAGE_KEY,
  validateSessionUser,
  isSessionAuthenticated,
  LOGIN_REDIRECT_PATH,
} from '@bahmni/services';
import React, { ReactNode, useEffect } from 'react';

interface AppContextProviderProps {
  children: ReactNode;
  /**
   * Holds off everything that needs an OpenMRS session. Set it while the user
   * is on a page that works without one, such as the login page; the work
   * starts once it turns false.
   */
  skipAuthenticatedCalls?: boolean;
}

export const AppContextProvider: React.FC<AppContextProviderProps> = ({
  children,
  skipAuthenticatedCalls = false,
}) => {
  // Without a session the server answers these calls with a 401 carrying a
  // Basic-auth challenge, which makes the browser raise its own login dialog
  // and the api client redirect away from the page the user is on.
  useEffect(() => {
    if (skipAuthenticatedCalls) {
      return;
    }
    getDefaultDateFormat()
      .then((dateFormat) => {
        dateFormat &&
          localStorage.setItem(DEFAULT_DATE_FORMAT_STORAGE_KEY, dateFormat);
      })
      .catch((error) => {
        // eslint-disable-next-line no-console
        console.error('Failed to load default date format:', error);
      });
  }, [skipAuthenticatedCalls]);

  // Nothing pushes a session change to the browser, so the OpenMRS session
  // user can only be re-checked when Bahmni next gets the chance. Returning to
  // the tab is that moment: the user has been away, which is exactly when they
  // could have logged into OpenMRS as somebody else. Deliberately not checked
  // on mount - an app still starting up is exactly when the session is least
  // reliable to read, and a check there logged out users who had done nothing
  // wrong. Checking as the tab is hidden would be too early for the opposite
  // reason: the user has not left yet, so any mismatch has not been created.
  useEffect(() => {
    if (skipAuthenticatedCalls) {
      return;
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      validateSessionUser().catch((error) => {
        // eslint-disable-next-line no-console
        console.error('Failed to validate the session user:', error);
      });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [skipAuthenticatedCalls]);

  // After logout, Back/Forward can restore a protected page from the browser's
  // back/forward cache. That restores the page exactly as it was left, without
  // running any code or API call, so neither the 401 redirect nor the checks
  // above ever get a chance to send the user to the login page. `pageshow`
  // with `persisted` is the one signal such a restore gives, so the session is
  // checked against the server there.
  useEffect(() => {
    if (skipAuthenticatedCalls) {
      return;
    }
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) {
        return;
      }
      isSessionAuthenticated().then((authenticated) => {
        if (!authenticated) {
          globalThis.location.href = LOGIN_REDIRECT_PATH;
        }
      });
    };

    globalThis.addEventListener('pageshow', handlePageShow);
    return () => globalThis.removeEventListener('pageshow', handlePageShow);
  }, [skipAuthenticatedCalls]);

  return <>{children}</>;
};

AppContextProvider.displayName = 'AppContextProvider';
