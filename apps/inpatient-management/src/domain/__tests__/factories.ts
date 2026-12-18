import type { BedLayoutItem, BedStatus } from '../../services/ward/models';

/** Builds a fresh layout item per call (no shared mutable fixtures, R-28). */
export const layoutItem = (
  overrides: Partial<BedLayoutItem> = {},
): BedLayoutItem => ({
  rowNumber: 1,
  columnNumber: 1,
  bedId: 1,
  bedUuid: 'bed-uuid-1',
  bedNumber: 'B1',
  status: 'AVAILABLE' as BedStatus,
  roomName: 'Room-1',
  bedTypeName: null,
  bedTagMaps: [],
  patient: null,
  occupantCount: 0,
  ...overrides,
});

/** An empty layout cell (a mapping with no bed). */
export const emptyCell = (
  rowNumber: number,
  columnNumber: number,
  roomName = 'Room-1',
): BedLayoutItem =>
  layoutItem({
    rowNumber,
    columnNumber,
    roomName,
    bedId: null,
    bedUuid: null,
    bedNumber: null,
    status: null,
  });
