/** Landmark ids and test ids of the bed layout (stable for E2E selectors, R-15). */
export const BED_GRID_ID = 'bed-grid';
export const BED_LIST_ID = 'bed-list';
export const BED_DETAILS_PANEL_ID = 'bed-details-panel';
export const BED_GRID_TEST_ID = 'bed-grid-test-id';
export const BED_LIST_TEST_ID = 'bed-list-test-id';
export const BED_DETAILS_PANEL_TEST_ID = 'bed-details-panel-test-id';
export const BED_VIEW_TOGGLE_TEST_ID = 'bed-view-toggle-test-id';
export const BED_LEGEND_TEST_ID = 'bed-legend-test-id';
export const BED_ANNOUNCEMENT_TEST_ID = 'bed-announcement-test-id';
export const BED_LIST_ERROR_TEST_ID = 'bed-list-error-test-id';
export const BED_PANEL_ERROR_TEST_ID = 'bed-panel-error-test-id';
export const BED_PANEL_SKELETON_TEST_ID = 'bed-panel-skeleton-test-id';

/** DOM attribute that carries the bed id of a bed button, and the selector arrow-key navigation uses. */
export const BED_ID_ATTRIBUTE = 'data-bed-id';
export const bedSelector = (bedId?: number): string =>
  bedId === undefined
    ? `[${BED_ID_ATTRIBUTE}]`
    : `[${BED_ID_ATTRIBUTE}="${bedId}"]`;

/** Test id of an empty grid slot (spacer) and of the tag marker of an occupied tagged bed. */
export const bedSpacerTestId = (row: number, column: number): string =>
  `bed-spacer-${row}-${column}-test-id`;
export const bedTagMarkerTestId = (bedId: number | null): string =>
  `bed-${bedId}-tag-marker-test-id`;

/** Element id of the icon of the grid/list toggle, and of the decorative icons of a bed button. */
export const BED_VIEW_ICON_ID = 'bed-view-icon';
export const bedIconId = (bedId: number | null): string => `bed-icon-${bedId}`;
export const bedConflictIconId = (bedId: number | null): string =>
  `bed-conflict-${bedId}`;

/** Test id of a bed button: `bed-<bedId>-test-id`. */
export const bedTestId = (bedId: number | null): string =>
  `bed-${bedId}-test-id`;

/** Runtime CSS custom property that carries a configured tag colour (AD-07 exception, FR-BED-021). */
export const BED_TAG_COLOR_VARIABLE = '--bed-tag-color';

/** Prefix of the synthetic row id and of the header keys of the room patient list (research D9). */
export const LIST_ROW_ID_PREFIX = 'row-';
export const LIST_COLUMN_PREFIX = 'col:';

/** i18n key prefix of a SQL column heading (FR-BED-038). */
export const LIST_HEADING_KEY_PREFIX = 'INPATIENT_LIST_HEADING_';

/**
 * Relative luminance above which a tag colour takes dark text (FR-BED-003): the crossover where the dark text token
 * (`--cds-text-primary`, #161616, luminance 0.008) gives more contrast than white text (the legacy white text was
 * unreadable on light colours, DEF-BED-08).
 */
export const TEXT_TONE_LUMINANCE_THRESHOLD = 0.197;

/** Viewports narrower than 1024 px use the single-column layout with the details accordion. */
export const TABLET_QUERY = '(max-width: 63.98rem)';
