import { get } from '../api';
import { SESSION_REQUEST_TIMEOUT_MS } from '../authService/constants';
import { SESSION_URL } from '../constants/app';
import {
  DEFAULT_LOCALE_CODE,
  DEFAULT_LOCALE_NAME,
  LOCALE_LANGUAGES_URL,
} from './constants';
import { LocaleInfo } from './models';

const REQUEST_OPTIONS = {
  skipAuthRedirect: true,
  timeout: SESSION_REQUEST_TIMEOUT_MS,
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// OpenMRS writes regional locales as pt-BR, while translation files and
// locale_languages.json use pt_BR.
const normaliseCode = (code: string): string => code.trim().replace(/-/g, '_');

const getDefaultLocales = (): LocaleInfo[] => [
  { code: DEFAULT_LOCALE_CODE, nativeName: DEFAULT_LOCALE_NAME },
];

// An expired JSESSIONID makes the first GET /session answer 401, but the
// response sets a fresh cookie, so a second attempt succeeds.
const getSession = async (): Promise<unknown> => {
  try {
    return await get<unknown>(SESSION_URL, REQUEST_OPTIONS);
  } catch {
    return get<unknown>(SESSION_URL, REQUEST_OPTIONS);
  }
};

// Anonymous GET /session carries the server's locale.allowed.list as
// allowedLocales. The global property itself needs a login.
const fetchAllowedCodes = async (): Promise<string[]> => {
  try {
    const session = await getSession();
    if (!isRecord(session) || !Array.isArray(session.allowedLocales)) {
      return [];
    }
    const codes = session.allowedLocales
      .filter((code): code is string => typeof code === 'string')
      .map(normaliseCode)
      .filter((code) => code !== '');
    return [...new Set(codes)];
  } catch {
    return [];
  }
};

const fetchNativeNames = async (): Promise<Map<string, string>> => {
  const names = new Map<string, string>();
  try {
    const config = await get<unknown>(LOCALE_LANGUAGES_URL, REQUEST_OPTIONS);
    if (!isRecord(config) || !Array.isArray(config.locales)) {
      return names;
    }
    for (const entry of config.locales as unknown[]) {
      if (
        isRecord(entry) &&
        typeof entry.code === 'string' &&
        typeof entry.nativeName === 'string'
      ) {
        const code = normaliseCode(entry.code);
        const nativeName = entry.nativeName.trim();
        if (code !== '' && nativeName !== '' && !names.has(code)) {
          names.set(code, nativeName);
        }
      }
    }
  } catch {
    // an unreadable names file leaves the map empty
  }
  return names;
};

/**
 * The languages the login page offers: the server's allowed locales, in the
 * server's order, each with its name from the v2 locale_languages.json. A code
 * the names file does not list is shown as the code itself.
 *
 * Never rejects. Without any allowed locales, or without a usable names file
 * (404, an HTML page from a proxy, a malformed body), it resolves to English
 * only so the dropdown still works. Both requests opt out of the 401 redirect
 * because they run on the login page itself.
 */
export const getAvailableLocales = async (): Promise<LocaleInfo[]> => {
  const [codes, names] = await Promise.all([
    fetchAllowedCodes(),
    fetchNativeNames(),
  ]);

  if (codes.length === 0 || names.size === 0) {
    return getDefaultLocales();
  }

  return codes.map((code) => ({
    code,
    nativeName: names.get(code) ?? code,
  }));
};
