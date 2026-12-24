import classNames from 'classnames';
import React from 'react';
import { useWindowedRows } from '../../hooks/useWindowedRows';
import styles from './styles/WindowedTileList.module.scss';

export interface WindowedTileListProps<T> {
  /** Every item, in display order; only the first batches are rendered. */
  items: T[];
  /** Renders the tile of one item. */
  renderItem: (item: T, position: number) => React.ReactNode;
  /** Stable key of one rendered tile. */
  getItemKey: (item: T, position: number) => string;
  /** Edge in px of the base tile the batch size is measured in (default 100). */
  tileSize?: number;
  /** Test id of the grid. */
  testId?: string;
  /** Test id of the sentinel that loads the next batch. */
  sentinelTestId?: string;
  className?: string;
}

/**
 * A grid of tiles rendered in batches while the user scrolls: a first batch sized to the window, one more each time
 * the sentinel below the grid comes into view. The batch resets when `items` changes.
 */
export const WindowedTileList = <T,>({
  items,
  renderItem,
  getItemKey,
  tileSize,
  testId,
  sentinelTestId,
  className,
}: WindowedTileListProps<T>) => {
  const { visibleRows, hasMore, sentinelRef } = useWindowedRows(
    items,
    tileSize,
  );

  return (
    <>
      <div className={classNames(styles.grid, className)} data-testid={testId}>
        {visibleRows.map((item, position) => (
          <React.Fragment key={getItemKey(item, position)}>
            {renderItem(item, position)}
          </React.Fragment>
        ))}
      </div>
      {hasMore && (
        <div
          ref={sentinelRef}
          className={styles.sentinel}
          data-testid={sentinelTestId}
        />
      )}
    </>
  );
};
