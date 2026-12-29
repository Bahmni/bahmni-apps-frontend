import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_WINDOW_TILE_SIZE,
  getWindowBatchSize,
} from '../utils/windowing';

/**
 * Client-side windowing of a long list: the first batch is rendered at once and one more batch each time the
 * sentinel enters the viewport, until every row is shown. The batch (see `getWindowBatchSize`) is recomputed on
 * window resize; the rendered count resets to one batch when `rows` changes.
 */
export const useWindowedRows = <T>(
  rows: T[],
  tileSize: number = DEFAULT_WINDOW_TILE_SIZE,
) => {
  const currentBatchSize = () =>
    getWindowBatchSize(globalThis.innerWidth, globalThis.innerHeight, tileSize);
  const [batch, setBatch] = useState(currentBatchSize);
  const [count, setCount] = useState(batch);
  const [windowedRows, setWindowedRows] = useState(rows);
  const sentinelRef = useRef<HTMLDivElement>(null);

  if (windowedRows !== rows) {
    setWindowedRows(rows);
    setCount(batch);
  }
  const hasMore = count < rows.length;

  useEffect(() => {
    const onResize = () =>
      setBatch(
        getWindowBatchSize(
          globalThis.innerWidth,
          globalThis.innerHeight,
          tileSize,
        ),
      );
    globalThis.addEventListener('resize', onResize);
    return () => globalThis.removeEventListener('resize', onResize);
  }, [tileSize]);

  // Observing again after each batch: a sentinel that is still in view loads the next one.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!hasMore || !sentinel) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setCount((current) => current + batch);
      }
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, batch, count]);

  return { visibleRows: rows.slice(0, count), hasMore, sentinelRef };
};
