import type { BedTagMapResponse, BedTagResponse } from '@bahmni/services';

/** A bed tag of the master data; the response is used as is (no mapping). */
export type BedTag = BedTagResponse;

/** The assignment of a tag to a bed, as carried by a bed layout item. */
export type BedTagMap = BedTagMapResponse;

/** What one Update must send: the tags to assign and EVERY map of a removed tag to delete. */
export interface TagDelta {
  toAdd: BedTag[];
  toRemove: BedTagMap[];
}

/** One request of an Update. */
export type TagOperation =
  | { kind: 'add'; tag: BedTag }
  | { kind: 'remove'; map: BedTagMap };

/** A request that was rejected; `status` is the HTTP status when the error carried one. */
export interface TagOperationFailure {
  operation: TagOperation;
  status?: number;
}

/** Outcome of an Update: errors are returned, never thrown, so partial success is representable. */
export interface TagUpdateResult {
  succeeded: TagOperation[];
  failed: TagOperationFailure[];
}

/** Input of one Update; `currentMaps` are the latest ward maps of the bed at submit time. */
export interface UpdateBedTagsInput {
  wardUuid: string;
  /** `BedLayoutItem.bedId`, the integer primary key (never `bedUuid`). */
  bedId: number;
  currentMaps: BedTagMap[];
  draft: BedTag[];
}

/** View state of the failure region derived from a `TagUpdateResult`. */
export interface TagUpdateSummary {
  outcome: 'noChange' | 'success' | 'failed';
  failures: Array<{
    operation: TagOperation;
    messageKey: string;
    name: string;
  }>;
  hasPermissionDenied: boolean;
  hasPartialSuccess: boolean;
}
