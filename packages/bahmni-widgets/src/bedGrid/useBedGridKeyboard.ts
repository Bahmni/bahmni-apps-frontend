import { getGridArrowTarget, type GridArrowKey } from '@bahmni/design-system';
import { useCallback, type KeyboardEvent } from 'react';
import { BED_ID_ATTRIBUTE, bedSelector } from '../bedLayout/constants';
import type { BedGridRows } from '../bedLayout/models';

const ARROW_KEYS: readonly string[] = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
];

/**
 * The bed that arrow-key navigation focuses next: Left/Right along the row skipping gaps, Up/Down to the nearest bed
 * of the closest row that has one, Home/End to the ends of the row. At an edge, or for an unknown bed, the focus
 * stays where it is.
 */
const getArrowTarget = (
  grid: BedGridRows,
  currentBedId: number,
  key: GridArrowKey,
): number =>
  getGridArrowTarget(
    grid.map((cells) => cells.map((cell) => cell.bed?.bedId ?? null)),
    currentBedId,
    key,
  );

/**
 * Arrow-key shortcuts between the beds of a grid: the handler goes on the grid container, finds the bed that has
 * focus and focuses the target. Every bed stays in the normal Tab order (no roving tabindex).
 */
export const useBedGridKeyboard = (grid: BedGridRows) =>
  useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (!ARROW_KEYS.includes(event.key)) return;
      const current = (event.target as HTMLElement).closest<HTMLElement>(
        bedSelector(),
      );
      const bedId = Number(current?.getAttribute(BED_ID_ATTRIBUTE));
      if (current === null || Number.isNaN(bedId)) return;
      event.preventDefault();
      const target = getArrowTarget(grid, bedId, event.key as GridArrowKey);
      event.currentTarget
        .querySelector<HTMLElement>(bedSelector(target))
        ?.focus();
    },
    [grid],
  );
