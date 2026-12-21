import { buildBedGrid } from '../bedGrid';
import { getArrowTarget } from '../gridNavigation';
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
  it('BM-BED-48: arrow keys move focus between the bed ids of the grid (gaps and empty rows skipped, edges keep focus)', () => {
    expect(getArrowTarget(grid, 1, 'ArrowRight')).toBe(2);
    expect(getArrowTarget(grid, 2, 'ArrowLeft')).toBe(1);
    expect(getArrowTarget(grid, 3, 'ArrowDown')).toBe(5);
    expect(getArrowTarget(grid, 5, 'ArrowUp')).toBe(3);
    expect(getArrowTarget(grid, 4, 'End')).toBe(7);
    expect(getArrowTarget(grid, 7, 'ArrowDown')).toBe(7);
  });

  it('BM-BED-48: a bed that is not in the grid stays where it is', () => {
    expect(getArrowTarget(grid, 99, 'ArrowRight')).toBe(99);
  });
});
