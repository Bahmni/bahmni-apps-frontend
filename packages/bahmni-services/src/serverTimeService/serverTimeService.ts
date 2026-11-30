import { get } from '../api';
import { SERVER_DATE_URL } from './constants';
import { ServerTimeZoneMismatch } from './models';

// The script prints `date +%z` ("+0530"); the colon form is accepted too so a
// differently configured proxy does not silently disable the warning.
const OFFSET_PATTERN = /^([+-])(\d{2}):?(\d{2})$/;

const parseOffsetMinutes = (offset: unknown): number | null => {
  if (typeof offset !== 'string') {
    return null;
  }
  const match = OFFSET_PATTERN.exec(offset.trim());
  if (!match) {
    return null;
  }
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === '-' ? -minutes : minutes;
};

// Same text the legacy login showed: the long zone name that Date.toString()
// puts in trailing parentheses, e.g. "India Standard Time".
const getBrowserTimeZoneName = (now: Date): string =>
  /\(([^)]+)\)\s*$/.exec(now.toString())?.[1] ??
  Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Compares the server's UTC offset (from the proxy's /cgi-bin/systemdate)
 * with the browser's, as the legacy login did, so the login page can warn that
 * dates and reports may look wrong.
 *
 * Resolves to null whenever there is nothing reliable to warn about: the
 * offsets match, the response has no usable offset, the body is not JSON, or
 * the request failed. The last two matter in practice - a proxy that does not
 * run the CGI returns the script's source with HTTP 200 - and a clock check
 * must never get in the way of logging in.
 */
export const getServerTimeZoneMismatch = async (
  now: Date = new Date(),
): Promise<ServerTimeZoneMismatch | null> => {
  let response: unknown;
  try {
    response = await get<unknown>(SERVER_DATE_URL, { skipAuthRedirect: true });
  } catch {
    return null;
  }
  if (typeof response !== 'object' || response === null) {
    return null;
  }

  const { date, offset } = response as { date?: unknown; offset?: unknown };
  const serverOffsetMinutes = parseOffsetMinutes(offset);
  // getTimezoneOffset is minutes *behind* UTC, so its sign is inverted
  // relative to `date +%z`.
  if (
    serverOffsetMinutes === null ||
    serverOffsetMinutes === -now.getTimezoneOffset()
  ) {
    return null;
  }

  return {
    serverTime: typeof date === 'string' ? date : '',
    browserTime: `${now.toLocaleString()} ${getBrowserTimeZoneName(now)}`,
  };
};
