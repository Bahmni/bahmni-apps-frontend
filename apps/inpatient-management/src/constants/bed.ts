/**
 * Landmark ids and test ids of the bed layout (stable for E2E selectors, R-15). The ids, test ids and DOM hooks of
 * the grid, cell, list and toolbar live with those widgets in `@bahmni/widgets`.
 */
export const BED_DETAILS_PANEL_ID = 'bed-details-panel';
export const BED_DETAILS_PANEL_TEST_ID = 'bed-details-panel-test-id';
export const BED_LEGEND_TEST_ID = 'bed-legend-test-id';
export const BED_ANNOUNCEMENT_TEST_ID = 'bed-announcement-test-id';
export const BED_LIST_ERROR_TEST_ID = 'bed-list-error-test-id';
export const BED_PANEL_ERROR_TEST_ID = 'bed-panel-error-test-id';
export const BED_PANEL_SKELETON_TEST_ID = 'bed-panel-skeleton-test-id';

/**
 * Relative luminance above which a tag colour takes dark text (FR-BED-003): the crossover where the dark text token
 * (`--cds-text-primary`, #161616, luminance 0.008) gives more contrast than white text (the legacy white text was
 * unreadable on light colours, DEF-BED-08).
 */
export const TEXT_TONE_LUMINANCE_THRESHOLD = 0.197;

/** Viewports narrower than 1024 px use the single-column layout with the details accordion. */
export const TABLET_QUERY = '(max-width: 63.98rem)';
