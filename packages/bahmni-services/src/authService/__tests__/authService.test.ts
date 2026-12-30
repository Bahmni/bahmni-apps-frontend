import { del, delWithFullResponse, get } from '../../api';
import { LOGIN_REDIRECT_PATH } from '../../api/constants';
import {
  BAHMNI_USER_COOKIE_NAME,
  BAHMNI_USER_LOCATION_COOKIE,
  SESSION_URL,
} from '../../constants/app';
import { deleteCookie, getCookieByName, setCookie } from '../../utils';
import {
  getSessionLocationState,
  isSessionAuthenticated,
  getSessionStatus,
  login,
  logout,
  validateSessionUser,
} from '../authService';
import {
  LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
  SESSION_REQUEST_TIMEOUT_MS,
} from '../constants';

jest.mock('../../api', () => ({
  del: jest.fn(),
  delWithFullResponse: jest.fn(),
  get: jest.fn(),
}));

const delFull = delWithFullResponse as jest.Mock;
const sessionResponse = (location?: string) => ({
  data: {},
  headers: location ? { location } : {},
});

jest.mock('../../utils', () => ({
  ...jest.requireActual('../../utils'),
  deleteCookie: jest.fn(),
  getCookieByName: jest.fn(),
  setCookie: jest.fn(),
}));

// The api client rethrows with the axios error as `cause`, so that is what a
// 401 (or any HTTP failure) looks like to login() once the redirect is skipped.
const clientError = (status: number) =>
  new Error('client message', {
    cause: { isAxiosError: true, response: { status } },
  });

describe('authService', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('login', () => {
    const credentials = { username: 'superman', password: 's3cret' };
    const authenticatedSession = {
      authenticated: true,
      user: { uuid: 'user-uuid' },
    };

    beforeEach(() => {
      jest.clearAllMocks();
      (del as jest.Mock).mockResolvedValue(undefined);
      (get as jest.Mock).mockResolvedValue(authenticatedSession);
    });

    it('should clear any stale session before sending the credentials', async () => {
      await login(credentials);

      expect(del).toHaveBeenCalledWith(SESSION_URL, {
        skipAuthRedirect: true,
        timeout: SESSION_REQUEST_TIMEOUT_MS,
      });
      expect((del as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(
        (get as jest.Mock).mock.invocationCallOrder[0],
      );
    });

    it('should still log in when clearing the stale session fails', async () => {
      (del as jest.Mock).mockRejectedValue(clientError(401));

      await expect(login(credentials)).resolves.toBe(authenticatedSession);
    });

    it('should request the session with only the uuid and skip the login redirect', async () => {
      await login(credentials);

      expect(get).toHaveBeenCalledWith(
        `${SESSION_URL}?v=custom:(uuid)`,
        expect.objectContaining({
          skipAuthRedirect: true,
          timeout: SESSION_REQUEST_TIMEOUT_MS,
        }),
      );
    });

    it('should send the credentials as a Basic Authorization header', async () => {
      await login(credentials);

      expect(get).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: {
            Authorization: `Basic ${btoa('superman:s3cret')}`,
          },
        }),
      );
    });

    it('should encode non-ASCII credentials as UTF-8', async () => {
      await login({ username: 'josé', password: 'pässwörd€' });

      const expected = Buffer.from('josé:pässwörd€', 'utf-8').toString(
        'base64',
      );
      expect(get).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: { Authorization: `Basic ${expected}` },
        }),
      );
    });

    it('should resolve with the session payload', async () => {
      await expect(login(credentials)).resolves.toBe(authenticatedSession);
    });

    it('should store the url encoded JSON username in a cookie that lasts 7 days', async () => {
      await login(credentials);

      expect(setCookie).toHaveBeenCalledWith(
        BAHMNI_USER_COOKIE_NAME,
        '%22superman%22',
        { expiresInDays: 7 },
      );
    });

    it('should throw the invalid credentials key and set no cookie when authenticated is false', async () => {
      (get as jest.Mock).mockResolvedValue({ authenticated: false });

      await expect(login(credentials)).rejects.toThrow(
        LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
      );
      expect(setCookie).not.toHaveBeenCalled();
    });

    it('should throw the invalid credentials key and set no cookie when the payload is empty', async () => {
      (get as jest.Mock).mockResolvedValue('');

      await expect(login(credentials)).rejects.toThrow(
        LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
      );
      expect(setCookie).not.toHaveBeenCalled();
    });

    it('should throw the invalid credentials key and set no cookie on a 401 wrapped by the api client', async () => {
      (get as jest.Mock).mockRejectedValue(clientError(401));

      await expect(login(credentials)).rejects.toThrow(
        LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
      );
      expect(setCookie).not.toHaveBeenCalled();
    });

    it('should throw the invalid credentials key on a bare 401 axios error', async () => {
      (get as jest.Mock).mockRejectedValue({
        isAxiosError: true,
        response: { status: 401 },
      });

      await expect(login(credentials)).rejects.toThrow(
        LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
      );
    });

    it('should rethrow other errors with their message and set no cookie', async () => {
      (get as jest.Mock).mockRejectedValue(clientError(500));

      await expect(login(credentials)).rejects.toThrow('client message');
      expect(setCookie).not.toHaveBeenCalled();
    });

    it('should rethrow network errors with their message', async () => {
      (get as jest.Mock).mockRejectedValue(new Error('Network Error'));

      await expect(login(credentials)).rejects.toThrow('Network Error');
    });

    it('should not carry the request config, and so the credentials, on the rethrown error', async () => {
      const authorization = `Basic ${Buffer.from('superman:s3cret').toString('base64')}`;
      (get as jest.Mock).mockRejectedValue(
        new Error('Request failed with status code 500', {
          cause: {
            isAxiosError: true,
            response: { status: 500 },
            config: { headers: { Authorization: authorization } },
          },
        }),
      );

      const error = await login(credentials).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(Error);
      expect((error as Error).cause).toBeUndefined();
      expect(
        JSON.stringify(error, Object.getOwnPropertyNames(error)),
      ).not.toContain(authorization);
    });

    it('should rethrow a non-Error rejection as an Error', async () => {
      (get as jest.Mock).mockRejectedValue('boom');

      await expect(login(credentials)).rejects.toThrow('boom');
    });
  });

  describe('getSessionStatus', () => {
    it('is expired when the server reports no authenticated session', async () => {
      (get as jest.Mock).mockResolvedValue({ authenticated: false });
      await expect(getSessionStatus()).resolves.toBe('expired');
    });

    it('is authenticated when the session is authenticated', async () => {
      (get as jest.Mock).mockResolvedValue({ authenticated: true });
      await expect(getSessionStatus()).resolves.toBe('authenticated');
    });

    it('is expired on a 401', async () => {
      (get as jest.Mock).mockRejectedValue(clientError(401));
      await expect(getSessionStatus()).resolves.toBe('expired');
    });

    it('is unknown on a network error, timeout or 5xx, which proves nothing either way', async () => {
      (get as jest.Mock).mockRejectedValue(new Error('Network Error'));
      await expect(getSessionStatus()).resolves.toBe('unknown');
      (get as jest.Mock).mockRejectedValue(clientError(503));
      await expect(getSessionStatus()).resolves.toBe('unknown');
      (get as jest.Mock).mockRejectedValue(
        new Error('timeout of 5000ms exceeded', {
          cause: { isAxiosError: true, code: 'ECONNABORTED' },
        }),
      );
      await expect(getSessionStatus()).resolves.toBe('unknown');
    });

    it('asks the server for a fresh answer', async () => {
      (get as jest.Mock).mockResolvedValue({ authenticated: true });
      await getSessionStatus();
      expect(get).toHaveBeenCalledWith(
        SESSION_URL,
        expect.objectContaining({
          headers: { 'Cache-Control': 'no-cache' },
        }),
      );
    });
  });

  describe('isSessionAuthenticated', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should be true for an authenticated session, skipping the login redirect', async () => {
      (get as jest.Mock).mockResolvedValue({ authenticated: true });

      await expect(isSessionAuthenticated()).resolves.toBe(true);
      expect(get).toHaveBeenCalledWith(SESSION_URL, {
        skipAuthRedirect: true,
        timeout: SESSION_REQUEST_TIMEOUT_MS,
      });
    });

    it('should be false for an unauthenticated session', async () => {
      (get as jest.Mock).mockResolvedValue({ authenticated: false });

      await expect(isSessionAuthenticated()).resolves.toBe(false);
    });

    it('should be false when the request fails', async () => {
      (get as jest.Mock).mockRejectedValue(clientError(401));

      await expect(isSessionAuthenticated()).resolves.toBe(false);
    });
  });

  describe('getSessionLocationState', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should report authenticated with a location when sessionLocation is present', async () => {
      (get as jest.Mock).mockResolvedValue({
        authenticated: true,
        sessionLocation: { uuid: 'loc-uuid' },
      });

      await expect(getSessionLocationState()).resolves.toEqual({
        authenticated: true,
        hasLocation: true,
      });
      expect(get).toHaveBeenCalledWith(SESSION_URL, {
        skipAuthRedirect: true,
        timeout: SESSION_REQUEST_TIMEOUT_MS,
      });
    });

    it('should report authenticated with no location when sessionLocation is absent', async () => {
      (get as jest.Mock).mockResolvedValue({ authenticated: true });

      await expect(getSessionLocationState()).resolves.toEqual({
        authenticated: true,
        hasLocation: false,
      });
    });

    it('should report not authenticated for an unauthenticated session, regardless of sessionLocation', async () => {
      (get as jest.Mock).mockResolvedValue({
        authenticated: false,
        sessionLocation: { uuid: 'loc-uuid' },
      });

      await expect(getSessionLocationState()).resolves.toEqual({
        authenticated: false,
        hasLocation: false,
      });
    });

    it('should report not authenticated when the request fails', async () => {
      (get as jest.Mock).mockRejectedValue(clientError(401));

      await expect(getSessionLocationState()).resolves.toEqual({
        authenticated: false,
        hasLocation: false,
      });
    });
  });

  describe('logout', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      delete (globalThis as { location?: Location }).location;
      (globalThis as { location: Partial<Location> }).location = {
        href: '',
        replace: jest.fn(),
      } as unknown as Location;
    });

    describe('on success', () => {
      beforeEach(() => {
        delFull.mockResolvedValue(sessionResponse());
      });

      it('should invalidate the server-side session with a request timeout', async () => {
        await logout();
        expect(delFull).toHaveBeenCalledWith(SESSION_URL, {
          timeout: SESSION_REQUEST_TIMEOUT_MS,
        });
      });

      it('should clear login cookies', async () => {
        await logout();
        expect(deleteCookie).toHaveBeenCalledWith(BAHMNI_USER_COOKIE_NAME);
        expect(deleteCookie).toHaveBeenCalledWith(BAHMNI_USER_LOCATION_COOKIE);
      });

      it('should clear local and session storage', async () => {
        localStorage.setItem('key', 'value');
        sessionStorage.setItem('key', 'value');
        await logout();
        expect(localStorage.getItem('key')).toBeNull();
        expect(sessionStorage.getItem('key')).toBeNull();
      });

      it('should keep the locale and command palette preferences', async () => {
        localStorage.setItem('NG_TRANSLATE_LANG_KEY', 'fr');
        localStorage.setItem('enableCommandPalette', 'true');
        await logout();
        expect(localStorage.getItem('NG_TRANSLATE_LANG_KEY')).toBe('fr');
        expect(localStorage.getItem('enableCommandPalette')).toBe('true');
      });

      it('should still redirect when clearing storage throws', async () => {
        const spy = jest
          .spyOn(Storage.prototype, 'clear')
          .mockImplementation(() => {
            throw new Error('SecurityError');
          });
        await logout();
        spy.mockRestore();
        expect(globalThis.location.replace).toHaveBeenCalledWith(
          LOGIN_REDIRECT_PATH,
        );
      });

      it('should replace the current page with the login page', async () => {
        await logout();
        expect(globalThis.location.replace).toHaveBeenCalledWith(
          LOGIN_REDIRECT_PATH,
        );
      });
    });

    describe('when the session call returns a Location header (SSO logout)', () => {
      const ssoLogoutUrl = 'https://idp.example.com/oauth2/logout';

      it('should redirect to the Location header url', async () => {
        delFull.mockResolvedValue(sessionResponse(ssoLogoutUrl));
        await logout();
        expect(globalThis.location.replace).toHaveBeenCalledWith(ssoLogoutUrl);
      });

      it('should still clear login cookies before redirecting', async () => {
        delFull.mockResolvedValue(sessionResponse(ssoLogoutUrl));
        await logout();
        expect(deleteCookie).toHaveBeenCalledWith(BAHMNI_USER_COOKIE_NAME);
        expect(deleteCookie).toHaveBeenCalledWith(BAHMNI_USER_LOCATION_COOKIE);
      });
    });

    describe('when the backend session call fails', () => {
      beforeEach(() => {
        delFull.mockRejectedValue(new Error('Network error'));
      });

      it('should reject with the error', async () => {
        await expect(logout()).rejects.toThrow('Network error');
      });

      it('should not clear cookies', async () => {
        await expect(logout()).rejects.toThrow();
        expect(deleteCookie).not.toHaveBeenCalled();
      });

      it('should not clear storage', async () => {
        localStorage.setItem('key', 'value');
        sessionStorage.setItem('key', 'value');
        await expect(logout()).rejects.toThrow();
        expect(localStorage.getItem('key')).toBe('value');
        expect(sessionStorage.getItem('key')).toBe('value');
      });

      it('should not redirect', async () => {
        await expect(logout()).rejects.toThrow();
        expect(globalThis.location.replace).not.toHaveBeenCalled();
      });
    });

    describe('when the session has already expired (401)', () => {
      const unauthorizedError = {
        isAxiosError: true,
        response: { status: 401 },
      };

      beforeEach(() => {
        delFull.mockRejectedValue(unauthorizedError);
      });

      it('should reject with the error', async () => {
        await expect(logout()).rejects.toBe(unauthorizedError);
      });

      it('should still clear local cookies so no stale session lingers', async () => {
        await expect(logout()).rejects.toBe(unauthorizedError);
        expect(deleteCookie).toHaveBeenCalledWith(BAHMNI_USER_COOKIE_NAME);
        expect(deleteCookie).toHaveBeenCalledWith(BAHMNI_USER_LOCATION_COOKIE);
      });

      it('should clear local and session storage', async () => {
        localStorage.setItem('key', 'value');
        sessionStorage.setItem('key', 'value');
        await expect(logout()).rejects.toBe(unauthorizedError);
        expect(localStorage.getItem('key')).toBeNull();
        expect(sessionStorage.getItem('key')).toBeNull();
      });

      it('should not redirect itself, leaving that to the api client interceptor', async () => {
        await expect(logout()).rejects.toBe(unauthorizedError);
        expect(globalThis.location.replace).not.toHaveBeenCalled();
      });
    });
  });

  describe('validateSessionUser', () => {
    const sessionOf = (username?: string) => ({
      user: username === undefined ? null : { username },
    });

    beforeEach(() => {
      jest.clearAllMocks();
      delete (globalThis as { location?: Location }).location;
      (globalThis as { location: Partial<Location> }).location = {
        href: '',
        replace: jest.fn(),
      } as unknown as Location;
      delFull.mockResolvedValue(sessionResponse());
    });

    describe('when the session user still matches the logged-in user', () => {
      it('should leave the session alone', async () => {
        (getCookieByName as jest.Mock).mockReturnValue('superman');
        (get as jest.Mock).mockResolvedValue(sessionOf('superman'));

        await validateSessionUser();

        expect(get).toHaveBeenCalledWith(SESSION_URL);
        expect(delFull).not.toHaveBeenCalled();
        expect(globalThis.location.replace).not.toHaveBeenCalled();
      });

      it('should compare case insensitively', async () => {
        (getCookieByName as jest.Mock).mockReturnValue('Superman');
        (get as jest.Mock).mockResolvedValue(sessionOf('superman'));

        await validateSessionUser();

        expect(delFull).not.toHaveBeenCalled();
      });

      it('should match a cookie value that is url encoded and quote wrapped', async () => {
        (getCookieByName as jest.Mock).mockReturnValue('%22superman%22');
        (get as jest.Mock).mockResolvedValue(sessionOf('superman'));

        await validateSessionUser();

        expect(delFull).not.toHaveBeenCalled();
      });
    });

    describe('when the session belongs to a different user', () => {
      beforeEach(() => {
        (getCookieByName as jest.Mock).mockReturnValue('superman');
        (get as jest.Mock).mockResolvedValue(sessionOf('registration'));
      });

      it('should end the OpenMRS session', async () => {
        await validateSessionUser();
        expect(delFull).toHaveBeenCalledWith(SESSION_URL, {
          timeout: SESSION_REQUEST_TIMEOUT_MS,
        });
      });

      it('should clear the login cookies', async () => {
        await validateSessionUser();
        expect(deleteCookie).toHaveBeenCalledWith(BAHMNI_USER_COOKIE_NAME);
        expect(deleteCookie).toHaveBeenCalledWith(BAHMNI_USER_LOCATION_COOKIE);
      });

      it('should redirect to the login page', async () => {
        await validateSessionUser();
        expect(globalThis.location.replace).toHaveBeenCalledWith(
          LOGIN_REDIRECT_PATH,
        );
      });
    });

    // An unreadable session user means nobody is authenticated, not that
    // somebody else is. Logging out on it ejected users mid-startup, when the
    // session legitimately reads as unauthenticated.
    it('should not log out when the session carries no user at all', async () => {
      (getCookieByName as jest.Mock).mockReturnValue('superman');
      (get as jest.Mock).mockResolvedValue(sessionOf(undefined));

      await validateSessionUser();

      expect(delFull).not.toHaveBeenCalled();
      expect(globalThis.location.replace).not.toHaveBeenCalled();
    });

    it('should not log out when the session user has an empty username', async () => {
      (getCookieByName as jest.Mock).mockReturnValue('superman');
      (get as jest.Mock).mockResolvedValue({ user: { username: '' } });

      await validateSessionUser();

      expect(delFull).not.toHaveBeenCalled();
      expect(globalThis.location.replace).not.toHaveBeenCalled();
    });

    it('should not log out when the session user has no username key', async () => {
      (getCookieByName as jest.Mock).mockReturnValue('superman');
      (get as jest.Mock).mockResolvedValue({ user: {} });

      await validateSessionUser();

      expect(delFull).not.toHaveBeenCalled();
      expect(globalThis.location.replace).not.toHaveBeenCalled();
    });

    it('should do nothing when no user is logged in through Bahmni', async () => {
      (getCookieByName as jest.Mock).mockReturnValue('');

      await validateSessionUser();

      expect(get).not.toHaveBeenCalled();
      expect(delFull).not.toHaveBeenCalled();
    });

    it('should not log anyone out when the session lookup fails', async () => {
      (getCookieByName as jest.Mock).mockReturnValue('superman');
      (get as jest.Mock).mockRejectedValue(new Error('Network error'));

      await expect(validateSessionUser()).resolves.toBeUndefined();

      expect(delFull).not.toHaveBeenCalled();
      expect(globalThis.location.replace).not.toHaveBeenCalled();
    });

    it('should share a single check between concurrent callers', async () => {
      (getCookieByName as jest.Mock).mockReturnValue('superman');
      (get as jest.Mock).mockResolvedValue(sessionOf('superman'));

      await Promise.all([
        validateSessionUser(),
        validateSessionUser(),
        validateSessionUser(),
      ]);

      expect(get).toHaveBeenCalledTimes(1);
    });

    it('should check again on a later call once the previous one settled', async () => {
      (getCookieByName as jest.Mock).mockReturnValue('superman');
      (get as jest.Mock).mockResolvedValue(sessionOf('superman'));

      await validateSessionUser();
      await validateSessionUser();

      expect(get).toHaveBeenCalledTimes(2);
    });
  });
});
