import { useEffect, useRef } from 'react';
import type { QueueRowView } from '../domain/mapQueueRow';
import { useQueueNavigation } from './useQueueNavigation';

/**
 * Opens a search result at once when it is the only one and its link is not refused (FR-QUEUE-023). Returns that row
 * (so the page shows no tile for it), or `undefined` when the rows must be shown as tiles instead.
 */
export const useSingleResultAutoOpen = (
  rows: QueueRowView[],
  forwardUrl: string | undefined,
): QueueRowView | undefined => {
  const { resolve, open } = useQueueNavigation();
  const singleRow = rows.length === 1 ? rows[0] : undefined;
  const autoOpenRow =
    singleRow && resolve(forwardUrl, singleRow).kind !== 'refused'
      ? singleRow
      : undefined;
  const openedRow = useRef<QueueRowView | undefined>(undefined);

  useEffect(() => {
    if (autoOpenRow && openedRow.current !== autoOpenRow) {
      openedRow.current = autoOpenRow;
      open(forwardUrl, autoOpenRow);
    }
  }, [autoOpenRow, forwardUrl, open]);

  return autoOpenRow;
};
