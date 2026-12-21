import { getGridArrowTarget, type GridArrowKey } from '@bahmni/design-system';
import type { BedGrid } from '../types/ward';

export type ArrowKey = GridArrowKey;

/**
 * The bed that arrow-key navigation focuses next (FR-BED-028, BM-BED-48): Left/Right along the row skipping gaps,
 * Up/Down to the nearest bed of the closest row that has one, Home/End to the ends of the row. At an edge, or for an
 * unknown bed, the focus stays where it is.
 */
export const getArrowTarget = (
  grid: BedGrid,
  currentBedId: number,
  key: ArrowKey,
): number =>
  getGridArrowTarget(
    grid.map((cells) => cells.map((cell) => cell.bed?.bedId ?? null)),
    currentBedId,
    key,
  );
