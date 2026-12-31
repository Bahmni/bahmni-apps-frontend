import { del, delWithFullResponse, get } from '../api';
import { redirectToLogin } from '../api/redirectToLogin';
import {
  BAHMNI_USER_COOKIE_NAME,
  LOGOUT_COOKIES,
  SESSION_URL,
} from '../constants/app';
import { getErrorKind } from '../errorHandling';
import { SessionResponse } from '../privilegeService/models';
import {
  deleteCookie,
  getCookieByName,
  decodeCookieValue,
  encodeValue,
  setCookie,
} from '../utils';
import {
  BAHMNI_USER_COOKIE_EXPIRY_DAYS,
  LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
  SESSION_REQUEST_TIMEOUT_MS,
} from './constants';
import {
  LoginCredentials,
  LoginSessionResponse,
  SessionLocationState,
  SessionStatus,
} from './models';

/**
 * Logs the user in against the OpenMRS session endpoint with HTTP Basic
 * credentials and records the username in the bahmni.user cookie.
 *
 * Wrong credentials do not come back as a 401: OpenMRS answers 200 with
 * `authenticated: false`. A 401 only occurs when the browser still sends an
 * expired JSESSIONID, which the server rejects even for correct credentials.
 * Both are reported as the same invalid-credentials error.
 * @returns The session payload, with `authenticated: true`
 * @throws Error(LOGIN_INVALID_CREDENTIALS_ERROR_KEY) when the credentials are
 * rejected; any other failure (network, 5xx) is rethrown with its message
 * only, so the credentials in the request config do not travel with it
 */
export const login = async ({
  username,
  password,
}: LoginCredentials): Promise<LoginSessionResponse> => {
  // Clears a session left over from an earlier visit first. Without this, an
  // expired JSESSIONID in the browser makes the server answer 401 "Session
  // timed out" even for correct credentials, and only a second attempt works.
  // Failure is ignored: with nothing to clear the call is a no-op, and a
  // failed clean-up must not block a login that might still succeed.
  try {
    await del(SESSION_URL, {
      skipAuthRedirect: true,
      timeout: SESSION_REQUEST_TIMEOUT_MS,
    });
  } catch {
    // intentionally ignored
  }

  let session: LoginSessionResponse;
  try {
    session = await get<LoginSessionResponse>(
      `${SESSION_URL}?v=custom:(uuid)`,
      {
        headers: {
          // UTF-8-safe base64, as OpenMRS decodes Basic credentials as UTF-8
          Authorization: `Basic ${encodeValue(`${username}:${password}`)}`,
        },
        skipAuthRedirect: true,
        timeout: SESSION_REQUEST_TIMEOUT_MS,
      },
    );
  } catch (error) {
    if (getErrorKind(error) === 'unauthorized') {
      throw new Error(LOGIN_INVALID_CREDENTIALS_ERROR_KEY);
    }
    // The original error carries the request config on its `cause`, including
    // the Authorization header with the base64 username:password. A fresh error
    // keeps the message but cannot leak the credentials to whatever logs it.
    throw new Error(error instanceof Error ? error.message : String(error));
  }

  if (session?.authenticated !== true) {
    throw new Error(LOGIN_INVALID_CREDENTIALS_ERROR_KEY);
  }

  // Stored as JSON, then URL-encoded (bahmni.user reads as %22superman%22), so
  // the Angular apps and decodeCookieValue read it the same way.
  setCookie(
    BAHMNI_USER_COOKIE_NAME,
    encodeURIComponent(JSON.stringify(username)),
    { expiresInDays: BAHMNI_USER_COOKIE_EXPIRY_DAYS },
  );
  return session;
};

// Shared by isSessionAuthenticated and getSessionLocationState, which both
// otherwise issued the same GET /session back-to-back on the login→location
// transition. Never throws: any failure, or no session at all, is reported as
// `authenticated: false` so both callers can treat it as "not logged in".
const fetchSession = async (): Promise<LoginSessionResponse | null> => {
  try {
    const session = await get<LoginSessionResponse>(SESSION_URL, {
      skipAuthRedirect: true,
      timeout: SESSION_REQUEST_TIMEOUT_MS,
    });
    return session?.authenticated === true ? session : null;
  } catch {
    return null;
  }
};

/**
 * Whether the browser already holds an authenticated OpenMRS session, so the
 * login page can skip itself. Never throws: any failure counts as "not logged
 * in", and the request opts out of the 401 redirect because it runs on the
 * login page itself.
 */
export const isSessionAuthenticated = async (): Promise<boolean> =>
  (await fetchSession()) !== null;

/**
 * What the server says about the current session. `expired` is a definitive
 * answer only: a 401, or a 200 with `authenticated: false`. Network errors,
 * timeouts and 5xx are `unknown`, so callers can neither log a valid user out
 * on a flaky connection nor treat the failure as proof the session is still
 * valid. Sent with `Cache-Control: no-cache` so the answer always comes from
 * the server, never from a cached pre-logout response.
 */
export const getSessionStatus = async (): Promise<SessionStatus> => {
  try {
    const session = await get<LoginSessionResponse>(SESSION_URL, {
      skipAuthRedirect: true,
      timeout: SESSION_REQUEST_TIMEOUT_MS,
      headers: { 'Cache-Control': 'no-cache' },
    });
    return session?.authenticated === true ? 'authenticated' : 'expired';
  } catch (error) {
    return getErrorKind(error) === 'unauthorized' ? 'expired' : 'unknown';
  }
};

/**
 * Whether the browser already holds an authenticated session, and whether that
 * session already has a login location attached. Used by the location page to
 * decide whether to send the user straight to Home (AC 15) instead of
 * re-asking for a location — decided from the server's `sessionLocation`,
 * never from the `bahmni.user.location` cookie, which can outlive a session.
 * Never throws: any failure, or no session at all, counts as "not
 * authenticated", matching `isSessionAuthenticated`.
 */
export const getSessionLocationState =
  async (): Promise<SessionLocationState> => {
    const session = await fetchSession();
    if (!session) {
      return { authenticated: false, hasLocation: false };
    }
    return {
      authenticated: true,
      hasLocation: Boolean(session.sessionLocation?.uuid),
    };
  };

// Preferences that are not session data and must survive logout: the locale
// (set by the legacy Angular UI, read by the login page) and the command
// palette toggle.
const LOGOUT_PRESERVED_STORAGE_KEYS = [
  'NG_TRANSLATE_LANG_KEY',
  'enableCommandPalette',
];

// Never throws: the server session is already gone by the time this runs, so
// a storage failure (e.g. SecurityError) must not block the redirect.
const clearLocalSessionState = (): void => {
  try {
    LOGOUT_COOKIES.forEach((cookieName) => deleteCookie(cookieName));
    const preserved = LOGOUT_PRESERVED_STORAGE_KEYS.flatMap((key) => {
      const value = localStorage.getItem(key);
      return value === null ? [] : [[key, value] as const];
    });
    localStorage.clear();
    preserved.forEach(([key, value]) => localStorage.setItem(key, value));
    sessionStorage.clear();
  } catch {
    // intentionally ignored
  }
};

/**
 * Logs the user out by invalidating the server-side session first, then clearing
 * the local session cookies and redirecting to the login page. When the backend
 * returns a Location header on the session call (SSO logout), the browser is
 * sent to that URL instead.
 *
 */
export const logout = async (): Promise<void> => {
  let redirectUrl: string | undefined;
  try {
    const response = await delWithFullResponse(SESSION_URL, {
      timeout: SESSION_REQUEST_TIMEOUT_MS,
    });
    redirectUrl = response.headers?.location as string | undefined;
  } catch (error) {
    // A 401 means the session had already ended server-side — the api client
    // interceptor redirects to login on its own, but local cookies must still
    // be cleared here so no stale session state lingers after that redirect.
    if (getErrorKind(error) === 'unauthorized') {
      clearLocalSessionState();
    }
    throw error;
  }
  clearLocalSessionState();
  if (redirectUrl?.length) {
    globalThis.location.replace(redirectUrl);
  } else {
    redirectToLogin();
  }
};

// Bahmni takes the logged-in identity from the bahmni.user cookie, while
// OpenMRS decides what the caller may actually do from its own server-side
// session. Logging into OpenMRS directly as a different user leaves the cookie
// stale: Bahmni keeps showing the old username while operating with the new
// user's privileges. Nothing surfaces as an error, because the session is
// perfectly valid — it just belongs to someone else.

// The events that trigger a check can fire in quick succession, so a check
// already running is reused instead of issuing a second /session request.
let inFlightCheck: Promise<void> | null = null;

const runSessionUserCheck = async (): Promise<void> => {
  // The username Bahmni recorded at login. No cookie means nobody logged in
  // through Bahmni, so there is no recorded identity to contradict. Any
  // subsequent call returns a 401, which the api client interceptor already
  // redirects to login on.
  const encodedCookieUsername = getCookieByName(BAHMNI_USER_COOKIE_NAME);
  if (!encodedCookieUsername) {
    return;
  }
  const cookieUsername = decodeCookieValue(encodedCookieUsername);

  let session: SessionResponse;
  try {
    session = await get<SessionResponse>(SESSION_URL);
  } catch {
    // A failed lookup is not evidence that the user changed — a network blip
    // looks identical — so the session is left alone rather than logging
    // someone out on a false positive.
    return;
  }

  // Only a username we can actually read, and which actually differs, is
  // treated as the user having changed. A session reporting no identifiable
  // user is deliberately left alone: it means nobody is authenticated rather
  // than somebody else being authenticated, and the api client already
  // redirects to login on the 401 that the next real request returns. Logging
  // out here instead would fire during the gaps where the session legitimately
  // reads as unauthenticated - notably while an app is still starting up - and
  // eject a user who was doing nothing wrong.
  const sessionUsername = session.user?.username;
  if (!sessionUsername) {
    return;
  }
  // Compared case-insensitively because the two sides hold the same name in
  // different forms: the cookie keeps whatever was typed at login, while the
  // session reports the stored form. That is safe here because OpenMRS
  // resolves username case-variants to one account - superman, SUPERMAN and
  // SuPerMan all authenticate and come back as username "superman" on user
  // uuid d7a669e7-5e07-11ef-8f7c-0242ac120002 - so Admin and admin cannot be
  // two distinct users that a case-sensitive check would need to tell apart.
  // Comparing an unambiguous identifier instead is not open to us: the cookie
  // only ever carries a username, never a uuid.
  if (sessionUsername.toLowerCase() === cookieUsername.toLowerCase()) {
    return;
  }

  await logout();
};

/**
 * Invalidates the session when the OpenMRS session user no longer matches the
 * user Bahmni recorded at login, ending the OpenMRS session too and
 * redirecting to the login page. Safe to call repeatedly — concurrent calls
 * share a single check.
 * @returns Promise resolving once the check, and any logout, has completed
 * @throws Error when the logout itself fails
 */
export const validateSessionUser = async (): Promise<void> => {
  inFlightCheck ??= runSessionUserCheck().finally(() => {
    inFlightCheck = null;
  });
  return inFlightCheck;
};
