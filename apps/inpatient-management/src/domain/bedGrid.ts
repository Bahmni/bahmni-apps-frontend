import type { BedCell, BedGrid, BedLayoutItem } from '../services/ward/models';

const cellKey = (row: number, column: number) => `${row}:${column}`;

/**
 * Builds the rectangular bed grid of a ward or room layout (FR-DATA-007): rows `1..max(1, maxRow)`,
 * columns `1..max(1, maxColumn)`, exactly one cell per coordinate, explicit empty cells, first item wins
 * on a duplicate coordinate. Pure: the input is not mutated and nothing is remembered between calls.
 */
export const buildBedGrid = (items: BedLayoutItem[]): BedGrid => {
  const byCoordinate = new Map<string, BedLayoutItem>();
  let rowCount = 1;
  let columnCount = 1;
  items.forEach((item) => {
    const key = cellKey(item.rowNumber, item.columnNumber);
    if (!byCoordinate.has(key)) byCoordinate.set(key, item);
    rowCount = Math.max(rowCount, item.rowNumber);
    columnCount = Math.max(columnCount, item.columnNumber);
  });

  return Array.from({ length: rowCount }, (_, rowIndex): BedCell[] =>
    Array.from({ length: columnCount }, (__, columnIndex): BedCell => {
      const rowNumber = rowIndex + 1;
      const columnNumber = columnIndex + 1;
      const item = byCoordinate.get(cellKey(rowNumber, columnNumber));
      const bed = item && item.bedId !== null ? item : null;
      return {
        rowNumber,
        columnNumber,
        isEmpty: bed === null,
        isAvailable: item?.status === 'AVAILABLE',
        bed,
      };
    }),
  );
};
