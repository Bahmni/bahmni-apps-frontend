import type { BedTagMapResponse, BedTagResponse } from '@bahmni/services';

/** A bed tag of the master data; the response is used as is (no mapping). */
export type BedTag = BedTagResponse;

/** The assignment of a tag to a bed, as carried by a bed layout item. */
export type BedTagMap = BedTagMapResponse;
