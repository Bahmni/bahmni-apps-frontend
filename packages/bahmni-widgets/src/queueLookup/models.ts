/** A patient of a queue or search result as the tile shows it. */
export interface QueueTileRow {
  /** Empty for a row that cannot be opened. */
  uuid: string;
  name: string;
  identifier: string;
  extraIdentifier: string;
  hasBeenAdmitted: boolean;
}

/** The count shown after a queue tab label. */
export type QueueTabCount =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; count: number };
