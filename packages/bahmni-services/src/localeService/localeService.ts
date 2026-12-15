import { get } from '../api';
import { SESSION_REQUEST_TIMEOUT_MS } from '../authService/constants';
import { SESSION_URL } from '../constants/app';
import { getErrorKind } from '../errorHandling';
import { DEFAULT_LOCALE } from '../i18n/constants';
import { isLocaleCode, toLocaleCode } from '../i18n/localeCode';
import type { SessionResponse } from '../privilegeService';
import { isRecord } from '../utils';
import { DEFAULT_LOCALE_NAME, LOCALE_LANGUAGES_URL } from './constants';
import { LocaleInfo } from './models';

const REQUEST_OPTIONS = {
  skipAuthRedirect: true,
  timeout: SESSION_REQUEST_TIMEOUT_MS,
};

const getDefaultLocales = (): LocaleInfo[] => [
  { code: DEFAULT_LOCALE, nativeName: DEFAULT_LOCALE_NAME },
];

// An expired JSESSIONID makes the first GET /session answer 401, but the
// response sets a fresh cookie, so a second attempt succeeds.
const getSession = async (): Promise<SessionResponse> => {
  try {
    return await get<SessionResponse>(SESSION_URL, REQUEST_OPTIONS);
  } catch (error) {
    if (getErrorKind(error) !== 'unauthorized') {
      throw error;
    }
    return get<SessionResponse>(SESSION_URL, REQUEST_OPTIONS);
  }
};

// Anonymous GET /session carries the server's locale.allowed.list as
// allowedLocales. The global property itself needs a login.
const fetchAllowedCodes = async (): Promise<string[]> => {
  try {
    // A proxy can answer with a page instead of JSON, so the shape is checked.
    const allowed: unknown = (await getSession())?.allowedLocales;
    if (!Array.isArray(allowed)) {
      return [];
    }
    const codes = allowed
      .filter((code): code is string => typeof code === 'string')
      .map(toLocaleCode)
      .filter(isLocaleCode);
    return [...new Set(codes)];
  } catch {
    return [];
  }
};

// Keyed by lowercase code, so a casing difference between the server's allowed
// list and the names file still finds the name.
const fetchNativeNames = async (): Promise<Map<string, string>> => {
  const names = new Map<string, string>();
  try {
    const config = await get<unknown>(LOCALE_LANGUAGES_URL, REQUEST_OPTIONS);
    if (!isRecord(config) || !Array.isArray(config.locales)) {
      return names;
    }
    for (const entry of config.locales) {
      if (
        isRecord(entry) &&
        typeof entry.code === 'string' &&
        typeof entry.nativeName === 'string'
      ) {
        const code = toLocaleCode(entry.code);
        const nativeName = entry.nativeName.trim();
        const key = code.toLowerCase();
        if (isLocaleCode(code) && nativeName !== '' && !names.has(key)) {
          names.set(key, nativeName);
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
    nativeName: names.get(code.toLowerCase()) ?? code,
  }));
};

/**
 * The offered locale the app is currently in. The active language can be a
 * regional variant of an offered one (en-US for en, zh_Hans_CN for zh_Hans), or
 * use a dash where the offered code uses an underscore. The longest offered
 * prefix wins, and casing is ignored. Null when the active language is not
 * offered.
 */
export const findOfferedLocale = (
  locales: LocaleInfo[],
  language: string | undefined,
): LocaleInfo | null => {
  const segments = toLocaleCode(language ?? '')
    .toLowerCase()
    .split('_');
  while (segments.length > 0) {
    const code = segments.join('_');
    const match = locales.find((locale) => locale.code.toLowerCase() === code);
    if (match) {
      return match;
    }
    segments.pop();
  }
  return null;
};
