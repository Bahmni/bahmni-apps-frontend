import { BED_ID_MAX } from '../constants/data';

const BED_ID_PATTERN = /^[1-9]\d*$/;

/**
 * Parses a bed id taken from a route: only a positive integer the server can parse is accepted. The bed
 * endpoint runs `Integer.parseInt`, so a uuid, `0` or a number above 2147483647 would be answered with HTTP 500
 * (FR-DATA-011, DEF-DATA-03). Returns `null` for anything else.
 */
export const parseBedId = (value: string | undefined): number | null => {
  if (value === undefined || !BED_ID_PATTERN.test(value)) return null;
  const bedId = Number(value);
  return bedId <= BED_ID_MAX ? bedId : null;
};
