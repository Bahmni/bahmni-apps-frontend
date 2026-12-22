import type {
  BedLayoutRoom,
  BedListRow,
  BedPrintContext,
} from '@bahmni/widgets';

/** The rows and headings the ward-list template prints (spec 009 FR-PRINT-002/003/006). */
export interface WardListPrintData {
  headings: string[];
  rows: BedListRow[];
}

const isBlank = (value: unknown): boolean =>
  value === null ||
  value === undefined ||
  (typeof value === 'string' && value.trim() === '');

/**
 * True when every configured column of the row is empty; `0` and `false` are content (the legacy check
 * treated them as empty and dropped, for example, an infant of age 0 - DEF-PRINT-06).
 */
export const isEmptyRow = (row: BedListRow, headings: string[]): boolean =>
  headings.every((heading) =>
    isBlank(
      // Own property only: a heading named `__proto__`, `constructor` or `toString` must not read an
      // inherited member and count as content (R-53).
      Object.prototype.hasOwnProperty.call(row, heading)
        ? row[heading]
        : undefined,
    ),
  );

/**
 * The printed table: the configured headings when `wardListPrintAttributes` is a non-empty list, else the
 * headings the list view displays, with the empty rows dropped and the displayed order kept (FR-PRINT-002/003/006).
 */
export const buildWardListPrintData = (
  context: Pick<BedPrintContext, 'headings' | 'rows'>,
  configuredAttributes: string[] | undefined,
): WardListPrintData => {
  const headings =
    configuredAttributes !== undefined && configuredAttributes.length > 0
      ? configuredAttributes
      : context.headings;
  return {
    headings,
    rows: context.rows.filter((row) => !isEmptyRow(row, headings)),
  };
};

/** The context the `WARD_LIST_V1` template reads: the ward and room names, the SQL handler and the occupancy. */
export const buildWardListRenderContext = (
  context: Pick<BedPrintContext, 'room' | 'wardName'>,
  handler: string | undefined,
  columns: string[] | undefined,
): Record<string, string> => {
  const room: BedLayoutRoom = context.room;
  return {
    wardName: context.wardName,
    roomName: room.name,
    handler: handler ?? '',
    columns: (columns ?? []).join(','),
    totalBeds: String(room.totalBeds),
    occupiedBeds: String(room.totalBeds - room.availableBeds),
  };
};
