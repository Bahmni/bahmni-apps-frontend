import type { BedStatus } from '../services/ward/models';

/**
 * Normalises the raw layout status: an empty cell has none, `AVAILABLE` stays, any other value counts as
 * occupied (legacy counted every non-AVAILABLE bed as occupied: `total - available`, FR-DATA-004).
 */
export const normaliseBedStatus = (
  raw: string | null | undefined,
  bedId: number | null,
): BedStatus | null => {
  if (bedId === null) return null;
  return raw === 'AVAILABLE' ? 'AVAILABLE' : 'OCCUPIED';
};
