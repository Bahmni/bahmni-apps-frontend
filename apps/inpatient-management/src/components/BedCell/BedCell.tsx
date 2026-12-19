import { Button, Icon } from '@bahmni/design-system';
import { useRef } from 'react';
import {
  BED_ID_ATTRIBUTE,
  BED_TAG_COLOR_VARIABLE,
  bedConflictIconId,
  bedIconId,
  bedTagMarkerTestId,
  bedTestId,
} from '../../constants/bed';
import { useBedCellView } from '../../hooks/useBedCellView';
import { useCssColorVariable } from '../../hooks/useCssColorVariable';
import type { ColorForTag } from '../../providers/inpatientConfig/models';
import type { BedLayoutItem } from '../../services/ward';
import styles from './styles/BedCell.module.scss';

interface BedCellProps {
  bed: BedLayoutItem;
  isSelected: boolean;
  isCurrent: boolean;
  colorForTags: ColorForTag[];
  onSelect: (bed: BedLayoutItem) => void;
}

type BedCellViewModel = ReturnType<typeof useBedCellView>;

/** Inside the bed button: the tag marker of an occupied tagged bed, the icon, number, conflict glyph and status text. */
const BedCellContent = ({
  bedId,
  view,
}: {
  bedId: number | null;
  view: BedCellViewModel;
}) => (
  <>
    {view.isOccupied && view.tagColor !== null && (
      <span
        className={styles.tagMarker}
        aria-hidden="true"
        data-testid={bedTagMarkerTestId(bedId)}
      />
    )}
    <span className={styles.content}>
      <span className={styles.heading}>
        <Icon
          name={view.isOccupied ? 'fa-user' : 'fa-bed'}
          ariaLabel=""
          id={bedIconId(bedId)}
        />
        <span className={styles.number}>{view.bedNumber}</span>
        {view.isConflict && (
          <Icon
            name="fa-triangle-exclamation"
            ariaLabel=""
            id={bedConflictIconId(bedId)}
          />
        )}
      </span>
      <span className={styles.status}>{view.statusText}</span>
    </span>
  </>
);

/** One bed of the grid: number, status as text + icon, occupant identifier, never colour alone (FR-BED-002). */
export const BedCell = ({
  bed,
  isSelected,
  isCurrent,
  colorForTags,
  onSelect,
}: BedCellProps) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const view = useBedCellView(bed, isCurrent, colorForTags);
  useCssColorVariable(wrapperRef, BED_TAG_COLOR_VARIABLE, view.tagColor);
  const classes = [
    styles.cell,
    view.isOccupied ? styles.occupied : styles.available,
    view.hasTagFill ? styles.taggedFill : null,
    view.hasTagFill &&
      (view.tone === 'dark' ? styles.toneDark : styles.toneLight),
    isSelected ? styles.selected : null,
    isCurrent ? styles.current : null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={wrapperRef} className={classes}>
      <Button
        kind="ghost"
        className={styles.button}
        aria-pressed={isSelected}
        aria-current={isCurrent ? 'true' : undefined}
        aria-label={view.accessibleName}
        title={view.accessibleName}
        {...{ [BED_ID_ATTRIBUTE]: bed.bedId }}
        testId={bedTestId(bed.bedId)}
        onClick={() => onSelect(bed)}
      >
        <BedCellContent bedId={bed.bedId} view={view} />
      </Button>
    </div>
  );
};
