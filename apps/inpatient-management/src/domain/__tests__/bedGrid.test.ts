import { buildBedGrid } from '../bedGrid';
import { emptyCell, layoutItem } from './factories';

describe('buildBedGrid', () => {
  it('BM-DATA-01 / DEF-BED-22: a 2x2 layout has explicit empty cells and only an AVAILABLE bed is available', () => {
    const grid = buildBedGrid([
      layoutItem({
        rowNumber: 1,
        columnNumber: 1,
        bedId: 1,
        status: 'AVAILABLE',
      }),
      layoutItem({
        rowNumber: 1,
        columnNumber: 2,
        bedId: 2,
        status: 'OCCUPIED',
      }),
      layoutItem({
        rowNumber: 2,
        columnNumber: 1,
        bedId: 3,
        status: 'AVAILABLE',
      }),
      emptyCell(2, 2),
    ]);

    expect(grid).toHaveLength(2);
    expect(grid[0]).toHaveLength(2);
    expect(grid[1][1]).toEqual({
      rowNumber: 2,
      columnNumber: 2,
      isEmpty: true,
      isAvailable: false,
      bed: null,
    });
    expect(grid[0][0]).toMatchObject({ isEmpty: false, isAvailable: true });
    expect(grid[0][1]).toMatchObject({ isEmpty: false, isAvailable: false });
    expect(grid[0][1].bed?.bedId).toBe(2);
  });

  it('BM-DATA-02: the grid size follows the largest row and column number', () => {
    const grid = buildBedGrid([layoutItem({ rowNumber: 3, columnNumber: 4 })]);

    expect(grid).toHaveLength(3);
    expect(grid.every((row) => row.length === 4)).toBe(true);
    expect(grid.flat().filter((cell) => !cell.isEmpty)).toHaveLength(1);
    expect(grid[2][3].bed?.rowNumber).toBe(3);
  });

  it('BM-DATA-03: an empty layout is one empty cell', () => {
    expect(buildBedGrid([])).toEqual([
      [
        {
          rowNumber: 1,
          columnNumber: 1,
          isEmpty: true,
          isAvailable: false,
          bed: null,
        },
      ],
    ]);
  });

  it('BM-DATA-57 / BM-BED-02: legacy case, beds at (1,1) and (2,2) give a 2x2 grid with empties at (1,2) and (2,1)', () => {
    const grid = buildBedGrid([
      layoutItem({ rowNumber: 1, columnNumber: 1, bedId: 1 }),
      layoutItem({ rowNumber: 2, columnNumber: 2, bedId: 2 }),
    ]);

    expect(grid.map((row) => row.map((cell) => cell.isEmpty))).toEqual([
      [false, true],
      [true, false],
    ]);
  });

  it('BM-DATA-04 / BM-DATA-58: a small layout after a big one is not enlarged by the earlier call, and the first item wins on a duplicate coordinate', () => {
    buildBedGrid([layoutItem({ rowNumber: 5, columnNumber: 6 })]);
    const input = [
      layoutItem({ rowNumber: 1, columnNumber: 1, bedId: 1 }),
      layoutItem({ rowNumber: 1, columnNumber: 1, bedId: 2 }),
    ];
    const snapshot = JSON.stringify(input);

    const grid = buildBedGrid(input);

    expect(grid).toHaveLength(1);
    expect(grid[0]).toHaveLength(1);
    expect(grid[0][0].bed?.bedId).toBe(1);
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});
