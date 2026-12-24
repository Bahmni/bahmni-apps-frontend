import { useTranslation } from '@bahmni/services';
import { BedCell, type BedCellView } from '../bedCell';
import {
  BED_GRID_ID,
  BED_GRID_TEST_ID,
  bedSpacerTestId,
} from '../bedLayout/constants';
import type { BedGridRows, BedLayoutItem } from '../bedLayout/models';
import styles from './styles/BedGrid.module.scss';
import { useBedGridKeyboard } from './useBedGridKeyboard';

export interface BedGridProps {
  grid: BedGridRows;
  roomName: string;
  selectedBedId: number | null;
  currentBedId: number | null;
  /** Texts, accessible name and tag colour of a bed, derived by the host app. */
  getBedView: (bed: BedLayoutItem, isCurrent: boolean) => BedCellView;
  onSelect: (bed: BedLayoutItem) => void;
}

interface GridRowProps extends Omit<BedGridProps, 'grid' | 'roomName'> {
  cells: BedGridRows[number];
}

/** One row of the grid: beds and aria-hidden spacers of the same width. */
const GridRow = ({
  cells,
  selectedBedId,
  currentBedId,
  getBedView,
  onSelect,
}: GridRowProps) => (
  <div className={styles.row}>
    {cells.map((cell) => {
      if (cell.bed === null) {
        return (
          <div
            key={`${cell.rowNumber}:${cell.columnNumber}`}
            className={styles.spacer}
            aria-hidden="true"
            data-testid={bedSpacerTestId(cell.rowNumber, cell.columnNumber)}
          />
        );
      }
      const isCurrent = cell.bed.bedId === currentBedId;
      return (
        <BedCell
          key={cell.bed.bedId}
          bed={cell.bed}
          view={getBedView(cell.bed, isCurrent)}
          isSelected={cell.bed.bedId === selectedBedId}
          isCurrent={isCurrent}
          onSelect={onSelect}
        />
      );
    })}
  </div>
);

/**
 * The beds of the displayed room in their physical rows and columns. Empty cells are aria-hidden spacers of the
 * same width, so rows share columns; every bed is a button in row-major DOM order.
 */
export const BedGrid = ({ grid, roomName, ...rowProps }: BedGridProps) => {
  const { t } = useTranslation();
  const onKeyDown = useBedGridKeyboard(grid);
  const hasBeds = grid.some((row) => row.some((cell) => !cell.isEmpty));

  return (
    <div
      id={BED_GRID_ID}
      data-testid={BED_GRID_TEST_ID}
      className={styles.grid}
      role="toolbar"
      onKeyDown={onKeyDown}
      aria-label={t('INPATIENT_BED_GRID_ARIA', { room: roomName })}
    >
      {hasBeds ? (
        grid.map((row) => (
          <GridRow key={row[0].rowNumber} cells={row} {...rowProps} />
        ))
      ) : (
        <p className={styles.empty}>{t('INPATIENT_BED_GRID_EMPTY')}</p>
      )}
    </div>
  );
};
