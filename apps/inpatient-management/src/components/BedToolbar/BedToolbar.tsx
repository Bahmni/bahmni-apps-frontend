import { Icon, IconButton } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import type { ReactNode } from 'react';
import { BED_VIEW_ICON_ID, BED_VIEW_TOGGLE_TEST_ID } from '../../constants/bed';
import type { BedPrintContext } from '../../domain/roomList';
import type { BedViewMode } from '../../providers/bedViewMode';
import type { ColorForTag } from '../../providers/inpatientConfig/models';
import { BedLegend } from '../BedLegend';
import styles from './styles/BedToolbar.module.scss';

export type { BedPrintContext };

export interface BedToolbarSlots {
  /** Spec 009: the returned node owns its button, its disabled state and its accessible name. */
  printAction?: (context: BedPrintContext) => ReactNode;
}

interface BedToolbarProps extends BedToolbarSlots {
  colorForTags: ColorForTag[];
  /** The "Current bed" legend item needs a bed or patient in context. */
  showCurrent: boolean;
  view: BedViewMode;
  /** False without a configured `wardListSqlSearchHandler`: the list view cannot be opened (DEF-BED-10). */
  listAvailable: boolean;
  onToggleView: () => void;
  /** `wardListPrintEnabled` of the deployment config. */
  printEnabled?: boolean;
  /** The displayed list, `null` until it has loaded. */
  printContext?: BedPrintContext | null;
}

/** Legend and grid/list toggle above the beds; the toggle is named after the view it switches to (FR-BED-014). */
export const BedToolbar = ({
  colorForTags,
  showCurrent,
  view,
  listAvailable,
  onToggleView,
  printEnabled = false,
  printContext = null,
  printAction,
}: BedToolbarProps) => {
  const { t } = useTranslation();
  const toList = view === 'grid';
  const isDisabled = toList && !listAvailable;
  const label = isDisabled
    ? t('INPATIENT_BED_LIST_UNAVAILABLE')
    : t(toList ? 'INPATIENT_BED_VIEW_TO_LIST' : 'INPATIENT_BED_VIEW_TO_GRID');

  return (
    <div className={styles.toolbar}>
      <BedLegend colorForTags={colorForTags} showCurrent={showCurrent} />
      {printEnabled &&
        view === 'list' &&
        printContext !== null &&
        printAction?.(printContext)}
      <IconButton
        kind="ghost"
        label={label}
        disabled={isDisabled}
        onClick={onToggleView}
        testId={BED_VIEW_TOGGLE_TEST_ID}
      >
        <Icon
          name={toList ? 'fa-list' : 'fa-th'}
          ariaLabel=""
          id={BED_VIEW_ICON_ID}
        />
      </IconButton>
    </div>
  );
};
