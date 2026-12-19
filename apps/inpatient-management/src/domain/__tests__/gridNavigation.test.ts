import { buildBedGrid } from '../bedGrid';
import { getArrowTarget, type ArrowKey } from '../gridNavigation';
import { layoutItem } from './factories';

const at = (bedId: number, rowNumber: number, columnNumber: number) =>
  layoutItem({ bedId, rowNumber, columnNumber, bedNumber: `B${bedId}` });

// Row 1: [1][ ][2][ ]   Row 2: [ ][3][ ][ ]   Row 3: empty   Row 4: [4][5][6][7]
const grid = buildBedGrid([
  at(1, 1, 1),
  at(2, 1, 3),
  at(3, 2, 2),
  at(4, 4, 1),
  at(5, 4, 2),
  at(6, 4, 3),
  at(7, 4, 4),
]);

describe('getArrowTarget', () => {
  it.each<[number, ArrowKey, number]>([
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
    'BM-BED-48: from bed %i, %s moves focus to bed %i (gaps and empty rows skipped, edges keep focus)',
    (from, key, to) => {
      expect(getArrowTarget(grid, from, key)).toBe(to);
    },
  );

  it('BM-BED-48: a bed that is not in the grid stays where it is', () => {
    expect(getArrowTarget(grid, 99, 'ArrowRight')).toBe(99);
  });
});
