import { QueryClient, QueryKey } from '@tanstack/react-query';
import { addDays } from 'date-fns';

/**
 * Refreshes React Query cache with advanced options
 * Performs cache operations: cancel, remove, invalidate, and optionally refetch
 *
 * @param queryClient - The React Query client instance
 * @param queryKey - The query key to refresh
 * @param opts - Optional configuration for cache refresh behavior
 * @param opts.exact - Whether to match query key exactly (default: true)
 * @param opts.refetchActiveNow - Whether to immediately refetch active queries (default: true)
 * @returns Promise that resolves when all operations complete
 */
export const refreshQueries = async (
  queryClient: QueryClient,
  queryKey: QueryKey,
  opts?: {
    exact?: boolean;
    refetchActiveNow?: boolean;
  },
): Promise<void> => {
  const { exact = true, refetchActiveNow = true } = opts ?? {};

  await queryClient.cancelQueries({ queryKey, exact });
  await queryClient.removeQueries({ queryKey, exact });
  await queryClient.invalidateQueries({ queryKey, exact });

  if (refetchActiveNow) {
    await queryClient.refetchQueries({ queryKey, exact, type: 'active' });
  }
};

/**
 * Generates a random ID
 * @returns {string} A random ID
 */
export const generateId = () => Math.random().toString(36).substring(2, 9);

/**
 * Generates a UUID v4
 * Uses globalThis.crypto.randomUUID() when available (browser, modern Node.js)
 * Falls back to crypto.getRandomValues() for cryptographically secure randomness
 * @returns {string} A UUID v4 string
 */
export const generateUUID = (): string => {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  // Fallback using crypto.getRandomValues for cryptographically secure random generation
  const crypto =
    globalThis.crypto || (globalThis as Record<string, unknown>).msCrypto;
  if (crypto && typeof crypto.getRandomValues === 'function') {
    const array = new Uint8Array(16);
    crypto.getRandomValues(array);

    // Set version to 4 (random)
    array[6] = (array[6] & 0x0f) | 0x40;
    // Set variant to RFC 4122
    array[8] = (array[8] & 0x3f) | 0x80;

    return Array.from(array)
      .map((byte, index) => {
        if (index === 4 || index === 6 || index === 8 || index === 10) {
          return '-' + byte.toString(16).padStart(2, '0');
        }
        return byte.toString(16).padStart(2, '0');
      })
      .join('');
  }
  // Crypto API is required for secure UUID generation
  throw new Error(
    'Crypto API (crypto.randomUUID or crypto.getRandomValues) is not available. ' +
      'UUID generation requires cryptographically secure random number generation.',
  );
};

/**
 * Converts a string to capital case (e.g., 'foo bar' -> 'Foo Bar')
 * @param input - The string to convert
 * @param delimiters - Optional string of delimiter characters (default: " -", space and hyphen)
 * @returns The string in capital case
 */
export function capitalize(input: string, delimiters: string = ' -'): string {
  if (!input) return '';
  const words = input.toLowerCase().split(new RegExp(`[${delimiters}]+`));
  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Gets the cookie value by name
 * @param name The name of the cookie to retrieve
 * @returns The cookie value or empty string if not found
 */
export function getCookieByName(name: string): string {
  const cookieString = document.cookie;
  const cookies = cookieString.split(';');

  for (const cookie of cookies) {
    const [cookieName, cookieValue] = cookie.trim().split('=');
    if (cookieName === name) {
      return cookieValue;
    }
  }

  return '';
}

/**
 * Url decodes a raw cookie value and strips the surrounding quotes. Cookies
 * written by the login flow are stored both url encoded and quote wrapped -
 * bahmni.user reads as %22superman%22 - so the raw value from getCookieByName
 * is rarely the one callers want. Takes the value rather than the cookie name
 * so callers keep getCookieByName as their seam for reading the cookie.
 * @param value The raw cookie value, as returned by getCookieByName
 * @returns The decoded value
 * @throws URIError when the value is not valid percent-encoding
 */
export function decodeCookieValue(value: string): string {
  return decodeURIComponent(value).replace(/^"(.*)"$/, '$1');
}

/**
 * Deletes a cookie by name
 * @param name The name of the cookie to delete
 * @param path The path of the cookie to delete (defaults to '/')
 */
export function deleteCookie(name: string, path: string = '/'): void {
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=${path};`;
}

/**
 * Sets a cookie with the given name and value
 * Always `SameSite=Lax`, and `Secure` when the page is served over https.
 * @param name The name of the cookie to set
 * @param value The value of the cookie
 * @param options.expiresInDays Days until the cookie expires; omit for a
 * session cookie
 */
export function setCookie(
  name: string,
  value: string,
  options?: { expiresInDays?: number },
): void {
  const expires =
    options?.expiresInDays === undefined
      ? ''
      : ` expires=${addDays(new Date(), options.expiresInDays).toUTCString()};`;
  const secure = window.location.protocol === 'https:' ? ' Secure;' : '';
  document.cookie = `${name}=${value}; path=/; SameSite=Lax;${secure}${expires}`;
}

export const isStringEmpty = (input?: string): boolean => {
  return !input || input.trim().length === 0;
};

/**
 * Returns priority index based on position in priority order array
 * Case insensitive matching with whitespace trimming
 * @param value - The value to find priority for
 * @param priorityOrder - Array defining priority order (index 0 = highest priority)
 * @returns Priority number (lower = higher priority), 999 for unknown values
 */
export const getPriorityByOrder = (
  value: string,
  priorityOrder: string[],
): number => {
  if (!value || !priorityOrder || priorityOrder.length === 0) {
    return 999;
  }

  const index = priorityOrder.findIndex(
    (item) => item.toLowerCase() === value.toLowerCase().trim(),
  );

  return index === -1 ? 999 : index;
};

/**
 * Interface for grouped items by date
 */
export interface GroupedByDate<T> {
  date: string;
  items: T[];
}

/**
 * Groups items by date extracted from each item
 * @param items - Array of items to group
 * @param dateExtractor - Function to extract date string from item
 * @returns Array of grouped items by date (no sorting applied)
 */
export function groupByDate<T>(
  items: T[],
  dateExtractor: (item: T) => string,
): GroupedByDate<T>[] {
  if (!items || items.length === 0) {
    return [];
  }

  const dateMap = new Map<string, T[]>();

  items.forEach((item) => {
    const dateKey = dateExtractor(item);

    if (!dateMap.has(dateKey)) {
      dateMap.set(dateKey, []);
    }

    dateMap.get(dateKey)!.push(item);
  });

  return Array.from(dateMap.entries()).map(([date, items]) => ({
    date,
    items,
  }));
}

/**
 * Filters out items that have replacement relationships
 * Removes both the replacing items (have replacement references) and the replaced items (referenced by others)
 * This prevents duplicate entries from showing in the UI where one item replaces another
 *
 * @param items - Array of items to filter
 * @param idExtractor - Function to extract unique identifier from each item
 * @param replacesExtractor - Function to extract array of replaced item IDs from each item
 * @returns Filtered array without replacement-related entries
 */
export function filterReplacementEntries<T>(
  items: T[],
  idExtractor: (item: T) => string,
  replacesExtractor: (item: T) => string[] | undefined,
): T[] {
  if (!items || items.length === 0) {
    return [];
  }

  const replacingIds = new Set<string>();
  const replacedIds = new Set<string>();

  // First pass: collect all replacing and replaced IDs
  items.forEach((item) => {
    const replaces = replacesExtractor(item);
    if (replaces && replaces.length > 0) {
      // This item is replacing others
      replacingIds.add(idExtractor(item));
      // Add all the IDs this item replaces
      replaces.forEach((replacedId) => {
        replacedIds.add(replacedId);
      });
    }
  });

  // Second pass: filter out items that are either replacing or replaced
  return items.filter((item) => {
    const itemId = idExtractor(item);
    const isReplacing = replacingIds.has(itemId);
    const isReplaced = replacedIds.has(itemId);
    return !isReplacing && !isReplaced;
  });
}

/**
 * Parses URL query parameters from a query string
 * @param locationSearchString - Optional query string to parse (defaults to window.location.search)
 * @returns Object containing parsed query parameters as key-value pairs
 */
export function parseQueryParams(
  locationSearchString?: string,
): Record<string, string> {
  const pl = /\+/g; // Regex for replacing addition symbol with a space
  const search = /([^&=]+)=?([^&]*)/g;
  const decode = (s: string) => decodeURIComponent(s.replace(pl, ' '));
  const queryString =
    locationSearchString ?? window.location.search.substring(1);

  const urlParams: Record<string, string> = {};
  let match: RegExpExecArray | null;

  while ((match = search.exec(queryString)) !== null) {
    urlParams[decode(match[1])] = decode(match[2]);
  }

  return urlParams;
}

/**
 * Formats a URL by replacing template placeholders with actual values
 * Template placeholders are in the format {{key}}
 * @param url - The URL template string containing placeholders
 * @param options - Object containing key-value pairs for placeholder replacement
 * @param useQueryParams - Whether to fallback to query parameters if a value is not found in options
 * @returns The formatted URL with all placeholders replaced
 */
export function formatUrl(
  url: string,
  options: Record<string, string>,
  useQueryParams?: boolean,
): string {
  const pattern = /{{([^}]*)}}/g;
  const matches = url.match(pattern);
  let replacedString = url;
  const checkQueryParams = useQueryParams ?? false;
  const queryParameters = checkQueryParams ? parseQueryParams() : {};

  if (matches) {
    matches.forEach((placeholder) => {
      const key = placeholder.replace('{{', '').replace('}}', '');
      let value = options[key];

      if (!value && checkQueryParams) {
        value = queryParameters[key] || '';
      }

      replacedString = replacedString.replace(placeholder, value);
    });
  }

  return replacedString.trim();
}

/**
 * Convert blob to base64 data URL
 * @param blob - The image blob
 * @returns Promise<string> - The base64 data URL
 */
export const blobToDataUrl = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

/**
 * Triggers a browser download of the given blob
 * @param blob - The file contents
 * @param filename - The name to save the file as
 */
export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

/**
 * Return the data type of the given value
 * @param value - Value for which the type is to be found
 * @returns string of what is the type of the input
 */
export const getValueType = (value: string | number): string => {
  if (typeof value === 'number' && !isNaN(value)) {
    return 'number';
  }

  if (typeof value !== 'string') {
    return typeof value;
  }

  const val = value.toLowerCase();

  if (val.endsWith('.pdf')) return 'PDF';

  const imageExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.svg'];
  if (imageExtensions.some((extn) => val.endsWith(extn))) return 'Image';

  const videoExtensions = ['.mp4', '.ogg', '.webm', '.mkv', '.flv'];
  if (videoExtensions.some((extn) => val.endsWith(extn))) return 'Video';

  if (typeof value === 'string') {
    return 'string';
  }

  return 'object';
};

/**
 * Converts a string to SCREAMING_SNAKE_CASE.
 *
 * Handles:
 * - camelCase (e.g., "helloWorld" → "HELLO_WORLD")
 * - PascalCase (e.g., "TestCase" → "TEST_CASE")
 * - Acronyms (e.g., "XMLParser" → "XML_PARSER")
 * - Spaces and hyphens (e.g., "Checked - in" → "CHECKED_IN")
 *
 * Multiple spaces or hyphens are normalized to a single underscore.
 *
 * @param str - The input string to convert.
 * @returns The transformed string in SCREAMING_SNAKE_CASE format.
 */
export function camelToScreamingSnakeCase(str: string): string {
  return str
    .replace(/[\s-]+/g, '_')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1_$2')
    .toUpperCase();
}

/**
 * Resolves the items array for a ComboBox based on the current query state.
 * Returns a single disabled sentinel item for loading, error, or empty states,
 * otherwise returns the actual items.
 *
 * @param isLoading - Whether the data is currently loading
 * @param isError - Whether the query encountered an error
 * @param items - The actual data items to display when available
 * @param toSentinel - Factory that creates a sentinel item of type T from a message string
 * @param messages - The translated message strings for each state
 */
export function resolveComboBoxItems<T extends object>(
  isLoading: boolean,
  isError: boolean,
  items: T[],
  toSentinel: (message: string) => T,
  messages: { loading: string; error: string; empty: string },
): (T & { disabled?: boolean })[] {
  const withDisabled = (msg: string): T & { disabled: true } => ({
    ...toSentinel(msg),
    disabled: true,
  });
  if (isLoading) return [withDisabled(messages.loading)];
  if (isError) return [withDisabled(messages.error)];
  if (!items.length) return [withDisabled(messages.empty)];
  return items;
}

export function convertToSentenceCase(str: string): string {
  if (!str) return '';

  return str
    .replaceAll(/[_-]/g, ' ')
    .replaceAll(/([a-z])([A-Z])/g, '$1 $2')
    .replaceAll(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .replaceAll(/([a-z])(\d)/gi, '$1 $2')
    .replaceAll(/(\d)([a-z])/gi, '$1 $2')
    .replaceAll(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/^./, (char) => char.toUpperCase());
}

export const formatGender = (
  value: string,
  t: (key: string) => string,
): string | null => {
  const raw = value.trim();
  if (!raw) return null;
  return t(`GENDER_${camelToScreamingSnakeCase(raw)}`);
};

export const formatCountry = (
  value: string,
  t: (key: string) => string,
): string | null => {
  const code = value.trim();
  if (!code) return null;
  const key = `COUNTRY_CODE_${camelToScreamingSnakeCase(code)}`;
  const translated = t(key);
  if (translated !== key) return translated;
  try {
    const displayNames = new Intl.DisplayNames([navigator.language], {
      type: 'region',
    });
    return displayNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
};

/**
 * Whether a value is a plain object, so its keys can be read safely. Arrays and
 * null are not.
 */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const encodeValue = (value: string): string =>
  btoa(
    encodeURIComponent(value).replace(/%([0-9A-F]{2})/g, (_, hex) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    ),
  );

export const decodeValue = (value: string): string =>
  decodeURIComponent(
    Array.from(
      atob(value),
      (c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'),
    ).join(''),
  );
