import { WindowedTileList } from '@bahmni/design-system';
import {
  QUEUE_TILE_LIST_TEST_ID,
  QUEUE_TILE_SENTINEL_TEST_ID,
} from '../queueLookup/constants';
import type { QueueTileRow } from '../queueLookup/models';
import { QueueTile } from '../queueTile';

export interface QueueTileListProps<Row extends QueueTileRow = QueueTileRow> {
  rows: Row[];
  showExtraId: boolean;
  onOpen: (row: Row) => void;
}

// The list only grows (server order, windowed) and resets with new rows, so the position is a stable key part.
const tileKey = (row: QueueTileRow, position: number): string =>
  `${row.uuid}:${position}`;

/** The rows as a grid of tiles in server order, rendered in batches while the user scrolls (FR-QUEUE-014, 019). */
export const QueueTileList = <Row extends QueueTileRow>({
  rows,
  showExtraId,
  onOpen,
}: QueueTileListProps<Row>) => (
  <WindowedTileList
    items={rows}
    getItemKey={tileKey}
    renderItem={(row) => (
      <QueueTile row={row} showExtraId={showExtraId} onOpen={onOpen} />
    )}
    testId={QUEUE_TILE_LIST_TEST_ID}
    sentinelTestId={QUEUE_TILE_SENTINEL_TEST_ID}
  />
);
