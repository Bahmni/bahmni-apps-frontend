/** Landmark ids, test ids and DOM hooks of the bed layout controls (stable for E2E selectors). */
export const BED_GRID_ID = 'bed-grid';
export const BED_LIST_ID = 'bed-list';
export const BED_GRID_TEST_ID = 'bed-grid-test-id';
export const BED_LIST_TEST_ID = 'bed-list-test-id';
export const BED_VIEW_TOGGLE_TEST_ID = 'bed-view-toggle-test-id';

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

/** Runtime CSS custom property that carries a configured tag colour (the only colour set at runtime). */
export const BED_TAG_COLOR_VARIABLE = '--bed-tag-color';

/** Prefix of the synthetic row id and of the header keys of the room patient list. */
export const LIST_ROW_ID_PREFIX = 'row-';
export const LIST_COLUMN_PREFIX = 'col:';

/** i18n key prefix of a SQL column heading; the host app ships the keys. */
export const LIST_HEADING_KEY_PREFIX = 'INPATIENT_LIST_HEADING_';
