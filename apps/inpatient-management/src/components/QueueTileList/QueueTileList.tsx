import {
  QUEUE_TILE_LIST_TEST_ID,
  QUEUE_TILE_SENTINEL_TEST_ID,
} from '../../constants/queue';
import type { QueueRowView } from '../../domain/mapQueueRow';
import { useWindowedRows } from '../../hooks/useWindowedRows';
import { QueueTile } from '../QueueTile';
import styles from './styles/QueueTileList.module.scss';

interface QueueTileListProps {
  rows: QueueRowView[];
  showExtraId: boolean;
  onOpen: (row: QueueRowView) => void;
}

// The list only grows (server order, windowed) and resets with new rows, so the position is a stable key part.
const tileKey = (row: QueueRowView, position: number): string =>
  `${row.uuid}:${position}`;

/** The rows as a grid of tiles in server order, rendered in batches while the user scrolls (FR-QUEUE-014, 019). */
export const QueueTileList = ({
  rows,
  showExtraId,
  onOpen,
}: QueueTileListProps) => {
  const { visibleRows, hasMore, sentinelRef } = useWindowedRows(rows);

  return (
    <>
      <div className={styles.grid} data-testid={QUEUE_TILE_LIST_TEST_ID}>
        {visibleRows.map((row, position) => (
          <QueueTile
            key={tileKey(row, position)}
            row={row}
            showExtraId={showExtraId}
            onOpen={onOpen}
          />
        ))}
      </div>
      {hasMore && (
        <div
          ref={sentinelRef}
          className={styles.sentinel}
          data-testid={QUEUE_TILE_SENTINEL_TEST_ID}
        />
      )}
    </>
  );
};
