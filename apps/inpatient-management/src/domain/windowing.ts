import { TILE_BASE_SIZE } from '../constants/queue';

/**
 * Tiles rendered per batch: half of the tiles that fit in the window (legacy base tile of 100 x 100 px,
 * FR-QUEUE-019), never less than 1.
 */
export const getWindowBatchSize = (
  innerWidth: number,
  innerHeight: number,
): number => {
  const fit = Math.ceil(
    (innerWidth * innerHeight) / (TILE_BASE_SIZE * TILE_BASE_SIZE),
  );
  return Math.max(1, Math.ceil(fit / 2));
};
