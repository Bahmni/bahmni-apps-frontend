import { getGridArrowTarget, type GridArrowKey } from '../gridNavigation';

// Row 0: [1][ ][2][ ]   Row 1: [ ][3][ ][ ]   Row 2: empty   Row 3: [4][5][6][7]
const grid = [[1, null, 2, null], [null, 3, undefined, null], [], [4, 5, 6, 7]];

describe('getGridArrowTarget', () => {
  it.each<[number, GridArrowKey, number]>([
    [1, 'ArrowRight', 2],
    [2, 'ArrowRight', 2],
    [2, 'ArrowLeft', 1],
    [1, 'ArrowLeft', 1],
    [1, 'ArrowDown', 3],
    [2, 'ArrowDown', 3],
    [3, 'ArrowDown', 5],
    [7, 'ArrowDown', 7],
    [5, 'ArrowUp', 3],
    [3, 'ArrowUp', 1],
    [1, 'ArrowUp', 1],
    [2, 'Home', 1],
    [1, 'End', 2],
    [6, 'Home', 4],
    [4, 'End', 7],
    [3, 'Home', 3],
    [3, 'End', 3],
  ])(
    'from item %i, %s moves focus to item %i (gaps and empty rows skipped, edges keep focus)',
    (from, key, to) => {
      expect(getGridArrowTarget(grid, from, key)).toBe(to);
    },
  );

  it('an item that is not in the grid stays where it is', () => {
    expect(getGridArrowTarget(grid, 99, 'ArrowRight')).toBe(99);
  });
});
