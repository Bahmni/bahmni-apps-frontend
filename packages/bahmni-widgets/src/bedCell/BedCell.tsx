import { Button, Icon, useCssColorVariable } from '@bahmni/design-system';
import { useRef } from 'react';
import {
  BED_ID_ATTRIBUTE,
  BED_TAG_COLOR_VARIABLE,
  bedConflictIconId,
  bedIconId,
  bedTagMarkerTestId,
  bedTestId,
} from '../bedLayout/constants';
import type { BedLayoutItem } from '../bedLayout/models';
import type { BedCellView } from './models';
import styles from './styles/BedCell.module.scss';

export interface BedCellProps {
  bed: BedLayoutItem;
  /** Texts, accessible name and tag colour of the bed, derived by the host app. */
  view: BedCellView;
  isSelected: boolean;
  isCurrent: boolean;
  onSelect: (bed: BedLayoutItem) => void;
}

/** Inside the bed button: the tag marker of an occupied tagged bed, the icon, number, conflict glyph and status text. */
const BedCellContent = ({
  bedId,
  view,
}: {
  bedId: number | null;
  view: BedCellView;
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

/** One bed of the grid: number, status as text + icon, occupant identifier, never colour alone. */
export const BedCell = ({
  bed,
  view,
  isSelected,
  isCurrent,
  onSelect,
}: BedCellProps) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  useCssColorVariable(wrapperRef, BED_TAG_COLOR_VARIABLE, view.tagColor);
  const classes = [
    styles.cell,
    view.isOccupied ? styles.occupied : styles.available,
    view.hasTagFill ? styles.taggedFill : null,
    view.hasTagFill &&
      (view.tone === 'dark' ? styles.toneDark : styles.toneLight),
    isSelected ? styles.selected : null,
    // The selected ring wins over the current-bed dashed outline (user decision 2026-12-22).
    isCurrent && !isSelected ? styles.current : null,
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
