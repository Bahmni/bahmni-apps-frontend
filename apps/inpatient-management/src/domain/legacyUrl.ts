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

const TOKEN_PATTERN = /{{([^}]*)}}/g;

const isMissing = (value: unknown): value is null | undefined =>
  value === null || value === undefined;

const pushOnce = (list: string[], key: string) => {
  if (!list.includes(key)) {
    list.push(key);
  }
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

  const formatted = url.replace(TOKEN_PATTERN, (_match, rawKey: string) => {
    const key = rawKey.trim();
    // Own property only: `{{__proto__}}` or `{{constructor}}` must not resolve an inherited member (R-53).
    const own = Object.prototype.hasOwnProperty.call(values, key)
      ? values[key]
      : undefined;
    // The query-parameter fallback is own-property only too (R-53): the parameters come from the URL.
    const fromQuery =
      isMissing(own) &&
      options.useQueryParams === true &&
      options.queryParams !== undefined &&
      Object.prototype.hasOwnProperty.call(options.queryParams, key)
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
