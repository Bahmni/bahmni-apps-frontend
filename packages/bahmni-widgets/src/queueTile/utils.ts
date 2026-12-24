import type { QueueTileRow } from '../queueLookup/models';

/** The tile title: the name, or the identifier when the name is empty (FR-QUEUE-035). */
export const getQueueTileTitle = (row: QueueTileRow): string =>
  row.name || row.identifier;
