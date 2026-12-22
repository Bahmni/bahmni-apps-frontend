import { Icon, IconButton } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import type { ReactNode } from 'react';
import {
  BED_VIEW_ICON_ID,
  BED_VIEW_TOGGLE_TEST_ID,
} from '../bedLayout/constants';
import type { BedPrintContext, BedViewMode } from '../bedLayout/models';
import styles from './styles/BedToolbar.module.scss';

export interface BedToolbarSlots {
  /** The returned node owns its button, its disabled state and its accessible name. */
  printAction?: (context: BedPrintContext) => ReactNode;
}

export interface BedToolbarProps extends BedToolbarSlots {
  /** The legend of the bed styles, rendered at the start of the toolbar. */
  legend: ReactNode;
  view: BedViewMode;
  /** False without a configured list source: the list view cannot be opened. */
  listAvailable: boolean;
  onToggleView: () => void;
  /** Deployment setting that allows printing the list. */
  printEnabled?: boolean;
  /** The displayed list, `null` until it has loaded. */
  printContext?: BedPrintContext | null;
}

/** Legend and grid/list toggle above the beds; the toggle is named after the view it switches to. */
export const BedToolbar = ({
  legend,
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
  const viewLabel = toList
    ? 'INPATIENT_BED_VIEW_TO_LIST'
    : 'INPATIENT_BED_VIEW_TO_GRID';
  const label = isDisabled ? t('INPATIENT_BED_LIST_UNAVAILABLE') : t(viewLabel);

  return (
    <div className={styles.toolbar}>
      {legend}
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
