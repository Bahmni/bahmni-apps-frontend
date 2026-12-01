import {
  getDefaultDateFormat,
  DEFAULT_DATE_FORMAT_STORAGE_KEY,
  LOGIN_ROUTE_PATH,
  validateSessionUser,
} from '@bahmni/services';
import React, { ReactNode, useEffect } from 'react';
import { matchPath, useLocation } from 'react-router';

interface AppContextProviderProps {
  children: ReactNode;
}

export const AppContextProvider: React.FC<AppContextProviderProps> = ({
  children,
}) => {
  // Everything below talks to OpenMRS endpoints that need a session. On the
  // login page there is none, and the server answers those calls with a 401
  // carrying a Basic-auth challenge, which makes the browser raise its own
  // login dialog and the api client redirect away from the page the user is
  // trying to log in on. Leaving the login page flips this flag, so the date
  // format is then loaded without needing a reload.
  const { pathname } = useLocation();
  // matchPath applies the router's own rules (case-insensitive, optional
  // trailing slash), so this agrees with what the route table renders.
  const isLoginPage =
    matchPath({ path: LOGIN_ROUTE_PATH, end: true }, pathname) !== null;

  useEffect(() => {
    if (isLoginPage) {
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
  }, [isLoginPage]);

  // Nothing pushes a session change to the browser, so the OpenMRS session
  // user can only be re-checked when Bahmni next gets the chance. Returning to
  // the tab is that moment: the user has been away, which is exactly when they
  // could have logged into OpenMRS as somebody else. Deliberately not checked
  // on mount - an app still starting up is exactly when the session is least
  // reliable to read, and a check there logged out users who had done nothing
  // wrong. Checking as the tab is hidden would be too early for the opposite
  // reason: the user has not left yet, so any mismatch has not been created.
  useEffect(() => {
    if (isLoginPage) {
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
  }, [isLoginPage]);

  return <>{children}</>;
};

AppContextProvider.displayName = 'AppContextProvider';
