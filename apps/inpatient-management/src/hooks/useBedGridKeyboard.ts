import { useCallback, type KeyboardEvent } from 'react';
import { BED_ID_ATTRIBUTE, bedSelector } from '../constants/bed';
import { getArrowTarget, type ArrowKey } from '../domain/gridNavigation';
import type { BedGrid } from '../services/ward';

const ARROW_KEYS: readonly string[] = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
];

/**
 * Arrow-key shortcuts between the beds of a grid (BM-BED-48): the handler goes on the grid container, finds the bed
 * that has focus and focuses the target. Every bed stays in the normal Tab order (no roving tabindex, research D12).
 */
export const useBedGridKeyboard = (grid: BedGrid) =>
  useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (!ARROW_KEYS.includes(event.key)) return;
      const current = (event.target as HTMLElement).closest<HTMLElement>(
        bedSelector(),
      );
      const bedId = Number(current?.getAttribute(BED_ID_ATTRIBUTE));
      if (current === null || Number.isNaN(bedId)) return;
      event.preventDefault();
      const target = getArrowTarget(grid, bedId, event.key as ArrowKey);
      event.currentTarget
        .querySelector<HTMLElement>(bedSelector(target))
        ?.focus();
    },
    [grid],
  );
