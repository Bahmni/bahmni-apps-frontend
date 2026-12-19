import type { BedGrid } from '../services/ward/models';

export type ArrowKey =
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'ArrowUp'
  | 'ArrowDown'
  | 'Home'
  | 'End';

interface Position {
  row: number;
  column: number;
  bedId: number;
}

/** Every bed of the grid with its row and column index, in row-major order. */
const bedPositions = (grid: BedGrid): Position[] =>
  grid.flatMap((cells, row) =>
    cells.flatMap((cell, column) =>
      cell.bed?.bedId == null ? [] : [{ row, column, bedId: cell.bed.bedId }],
    ),
  );

/** The bed of an adjacent row nearest to `column`; ties go to the lower column. */
const nearestInRow = (beds: Position[], column: number): Position | null =>
  beds.reduce<Position | null>(
    (best, bed) =>
      best === null ||
      Math.abs(bed.column - column) < Math.abs(best.column - column)
        ? bed
        : best,
    null,
  );

/**
 * The bed that arrow-key navigation focuses next (FR-BED-028, BM-BED-48): Left/Right along the row skipping gaps,
 * Up/Down to the nearest bed of the closest row that has one, Home/End to the ends of the row. At an edge, or for an
 * unknown bed, the focus stays where it is.
 */
export const getArrowTarget = (
  grid: BedGrid,
  currentBedId: number,
  key: ArrowKey,
): number => {
  const beds = bedPositions(grid);
  const current = beds.find((bed) => bed.bedId === currentBedId);
  if (!current) return currentBedId;
  const inRow = beds.filter((bed) => bed.row === current.row);
  const rowOf = (row: number) => beds.filter((bed) => bed.row === row);

  switch (key) {
    case 'ArrowLeft':
      return (
        inRow.filter((bed) => bed.column < current.column).at(-1)?.bedId ??
        currentBedId
      );
    case 'ArrowRight':
      return (
        inRow.find((bed) => bed.column > current.column)?.bedId ?? currentBedId
      );
    case 'Home':
      return inRow[0].bedId;
    case 'End':
      return inRow[inRow.length - 1].bedId;
    case 'ArrowDown':
    case 'ArrowUp': {
      const step = key === 'ArrowDown' ? 1 : -1;
      for (
        let row = current.row + step;
        row >= 0 && row < grid.length;
        row += step
      ) {
        const target = nearestInRow(rowOf(row), current.column);
        if (target) return target.bedId;
      }
      return currentBedId;
    }
  }
};
