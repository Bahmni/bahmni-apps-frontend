import { useTranslation } from '@bahmni/services';
import {
  BED_GRID_ID,
  BED_GRID_TEST_ID,
  bedSpacerTestId,
} from '../../constants/bed';
import { useBedGridKeyboard } from '../../hooks/useBedGridKeyboard';
import type { ColorForTag } from '../../providers/inpatientConfig/models';
import type {
  BedGrid as BedGridModel,
  BedLayoutItem,
} from '../../services/ward';
import { BedCell } from '../BedCell';
import styles from './styles/BedGrid.module.scss';

interface BedGridProps {
  grid: BedGridModel;
  roomName: string;
  selectedBedId: number | null;
  currentBedId: number | null;
  colorForTags: ColorForTag[];
  onSelect: (bed: BedLayoutItem) => void;
}

interface GridRowProps extends Omit<BedGridProps, 'grid' | 'roomName'> {
  cells: BedGridModel[number];
}

/** One row of the grid: beds and aria-hidden spacers of the same width. */
const GridRow = ({
  cells,
  selectedBedId,
  currentBedId,
  colorForTags,
  onSelect,
}: GridRowProps) => (
  <div className={styles.row}>
    {cells.map((cell) =>
      cell.bed === null ? (
        <div
          key={`${cell.rowNumber}:${cell.columnNumber}`}
          className={styles.spacer}
          aria-hidden="true"
          data-testid={bedSpacerTestId(cell.rowNumber, cell.columnNumber)}
        />
      ) : (
        <BedCell
          key={cell.bed.bedId}
          bed={cell.bed}
          isSelected={cell.bed.bedId === selectedBedId}
          isCurrent={cell.bed.bedId === currentBedId}
          colorForTags={colorForTags}
          onSelect={onSelect}
        />
      ),
    )}
  </div>
);

/**
 * The beds of the displayed room in their physical rows and columns (FR-BED-001). Empty cells are aria-hidden
 * spacers of the same width, so rows share columns; every bed is a button in row-major DOM order.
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
      role="group"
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
