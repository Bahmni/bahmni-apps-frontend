export type GridArrowKey =
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'ArrowUp'
  | 'ArrowDown'
  | 'Home'
  | 'End';

/** Rows of cells; an empty cell (a gap) is `null` or `undefined`. */
export type NavigableGrid<T> = ReadonlyArray<
  ReadonlyArray<T | null | undefined>
>;

interface Position<T> {
  row: number;
  column: number;
  item: T;
}

/** Every item of the grid with its row and column index, in row-major order. */
const itemPositions = <T>(grid: NavigableGrid<T>): Position<T>[] =>
  grid.flatMap((cells, row) =>
    cells.flatMap((item, column) =>
      item == null ? [] : [{ row, column, item }],
    ),
  );

/** The item of an adjacent row nearest to `column`; ties go to the lower column. */
const nearestInRow = <T>(
  items: Position<T>[],
  column: number,
): Position<T> | null =>
  items.reduce<Position<T> | null>(
    (best, item) =>
      best === null ||
      Math.abs(item.column - column) < Math.abs(best.column - column)
        ? item
        : best,
    null,
  );

/** The last item of the row left of `column`; a loop, because `findLast` needs the ES2023 lib and this package uses ES2022. */
const lastBefore = <T>(
  items: Position<T>[],
  column: number,
): Position<T> | undefined => {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    if (items[index].column < column) {
      return items[index];
    }
  }
  return undefined;
};

/**
 * The item that arrow-key navigation focuses next in a 2D grid with gaps: Left/Right along the row skipping gaps,
 * Up/Down to the nearest item of the closest row that has one, Home/End to the ends of the row. At an edge, or for an
 * item that is not in the grid, the focus stays where it is. Items are compared with `===`.
 */
export const getGridArrowTarget = <T>(
  grid: NavigableGrid<T>,
  current: T,
  key: GridArrowKey,
): T => {
  const items = itemPositions(grid);
  const here = items.find((entry) => entry.item === current);
  if (!here) return current;
  const inRow = items.filter((entry) => entry.row === here.row);
  const rowOf = (row: number) => items.filter((entry) => entry.row === row);

  switch (key) {
    case 'ArrowLeft':
      return lastBefore(inRow, here.column)?.item ?? current;
    case 'ArrowRight':
      return inRow.find((entry) => entry.column > here.column)?.item ?? current;
    case 'Home':
      return inRow[0].item;
    case 'End':
      return inRow.at(-1)?.item ?? current;
    case 'ArrowDown':
    case 'ArrowUp': {
      const step = key === 'ArrowDown' ? 1 : -1;
      for (
        let row = here.row + step;
        row >= 0 && row < grid.length;
        row += step
      ) {
        const target = nearestInRow(rowOf(row), here.column);
        if (target) return target.item;
      }
      return current;
    }
  }
};
