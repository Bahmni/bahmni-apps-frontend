import { LEGACY_APP_BASE_PATH } from '../constants/links';

/** Token values of a configured link; `undefined` and `null` mean "not supplied". */
export interface UrlValues {
  [token: string]: string | number | null | undefined;
}

export interface FormatUrlOptions {
  useQueryParams?: boolean;
  queryParams?: Record<string, string>;
}

/** `unresolved`: tokens without a value (undefined, null, missing); `empty`: tokens whose value is `""`. */
export interface FormatUrlResult {
  url: string;
  unresolved: string[];
  empty: string[];
}

const TOKEN_OPEN = '{{';
const TOKEN_CLOSE = '}}';

const isMissing = (value: unknown): value is null | undefined =>
  value === null || value === undefined;

const pushOnce = (list: string[], key: string) => {
  if (!list.includes(key)) {
    list.push(key);
  }
};

/**
 * Replaces every `{{token}}` placeholder left to right with `replaceToken`, in one linear scan. It takes the place of
 * `/{{([^}]*)}}/g`, which took quadratic time on links with many `{{` (Sonar S8786). As in that pattern, a key cannot
 * contain `}`. `Object.keys(...).includes` is used for own-property checks because the app's TypeScript lib is `dom`
 * only, so `Object.hasOwn` is not typed here.
 */
const replaceTokens = (
  url: string,
  replaceToken: (rawKey: string) => string,
): string => {
  const parts: string[] = [];
  let cursor = 0;
  let searchFrom = 0;

  for (;;) {
    const open = url.indexOf(TOKEN_OPEN, searchFrom);
    if (open === -1) {
      break;
    }
    const close = url.indexOf(TOKEN_CLOSE, open + TOKEN_OPEN.length);
    if (close === -1) {
      break;
    }
    const key = url.slice(open + TOKEN_OPEN.length, close);
    if (key.includes('}')) {
      // Not a placeholder: keep scanning from the next character, as the regex would.
      searchFrom = open + 1;
      continue;
    }
    parts.push(url.slice(cursor, open), replaceToken(key));
    cursor = close + TOKEN_CLOSE.length;
    searchFrom = cursor;
  }

  parts.push(url.slice(cursor));
  return parts.join('');
};

/**
 * Replaces the `{{token}}` placeholders of a configured link (spec 009 section 8.4): keys are trimmed, values are
 * inserted literally and percent-encoded, a missing value becomes `""` and is reported in `unresolved`.
 */
export const formatLegacyUrl = (
  url: string,
  values: UrlValues,
  options: FormatUrlOptions = {},
): FormatUrlResult => {
  const unresolved: string[] = [];
  const empty: string[] = [];

  const formatted = replaceTokens(url, (rawKey) => {
    const key = rawKey.trim();
    // Own property only: `{{__proto__}}` or `{{constructor}}` must not resolve an inherited member (R-53).
    const own = Object.keys(values).includes(key) ? values[key] : undefined;
    // The query-parameter fallback is own-property only too (R-53): the parameters come from the URL.
    const fromQuery =
      isMissing(own) &&
      options.useQueryParams === true &&
      options.queryParams !== undefined &&
      Object.keys(options.queryParams).includes(key)
        ? options.queryParams[key]
        : undefined;
    const value = isMissing(fromQuery) ? own : fromQuery;

    if (isMissing(value)) {
      pushOnce(unresolved, key);
      return '';
    }
    if (value === '') {
      pushOnce(empty, key);
      return '';
    }
    return encodeURIComponent(String(value));
  });

  return { url: formatted.trim(), unresolved, empty };
};

/**
 * Resolves a configured link against the page origin (relative links against the legacy base path) and returns it
 * only when it is a same-origin http(s) URL; anything else (`javascript:`, another origin) gives `null`.
 */
export const resolveLegacyUrl = (
  url: string,
  origin: string,
  legacyBasePath: string = LEGACY_APP_BASE_PATH,
): URL | null => {
  try {
    const resolved = new URL(url, new URL(legacyBasePath, origin));
    const isHttp =
      resolved.protocol === 'http:' || resolved.protocol === 'https:';
    return isHttp && resolved.origin === origin ? resolved : null;
  } catch {
    return null;
  }
};
