import { OCCUPANCY_QUERY_OPTIONS } from '../config/tanstackQuery';

/** Occupancy data is refetched this often while the tab is visible (FR-DATA-027). */
export const REFETCH_INTERVAL_MS = 30_000;

/** Largest bed id the server accepts: it parses the id with `Integer.parseInt` (FR-DATA-011). */
export const BED_ID_MAX = 2147483647;

/** Colour of a bed that has tags but no configured colour (FR-DATA-008). */
export const DEFAULT_BED_TAG_COLOR = '#D3D3D3';

/** A server message shown next to a localized error is cut to this many characters (FR-DATA-030). */
export const MAX_SERVER_MESSAGE_LENGTH = 200;

/** Failed queries are retried at most this many times (a derived failure is never retried). */
export const MAX_QUERY_RETRIES = 2;

/**
 * Options of every occupancy query that polls: stale after 30 s, always refetched on mount,
 * refetched on focus when stale and every 30 s while the tab is visible (FR-DATA-027).
 */
export const OCCUPANCY_POLLING_OPTIONS = {
  ...OCCUPANCY_QUERY_OPTIONS,
  refetchOnWindowFocus: true,
  refetchInterval: REFETCH_INTERVAL_MS,
};
