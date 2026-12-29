/** Edge, in px, of the base tile the batch size is measured in (legacy 100 x 100 px tile). */
export const DEFAULT_WINDOW_TILE_SIZE = 100;

/**
 * Items rendered per batch of a windowed list: half of the tiles of `tileSize` x `tileSize` px that fit in the
 * window, never less than 1.
 */
export const getWindowBatchSize = (
  innerWidth: number,
  innerHeight: number,
  tileSize: number = DEFAULT_WINDOW_TILE_SIZE,
): number => {
  const fit = Math.ceil((innerWidth * innerHeight) / (tileSize * tileSize));
  return Math.max(1, Math.ceil(fit / 2));
};
