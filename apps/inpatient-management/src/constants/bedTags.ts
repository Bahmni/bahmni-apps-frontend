/**
 * Stable DOM ids of the bed tag editor (Playwright-stable, R-15). Carbon's `Modal` gives its footer buttons no id, so the
 * Update and Cancel buttons are found by role and name.
 */
export const BED_TAG_IDS = {
  editButton: 'edit-bed-tags-button',
  dialog: 'bed-tags-dialog',
  tagInput: 'bed-tags-input',
} as const;

/** `data-testid` values of the bed tag editor, `<kebab-purpose>-test-id` (R-15). */
export const BED_TAG_TEST_IDS = {
  editButton: 'edit-bed-tags-button-test-id',
  dialog: 'bed-tags-dialog-test-id',
  picker: 'bed-tags-tag-picker-test-id',
  failures: 'bed-tags-failures-test-id',
  loading: 'bed-tags-loading-test-id',
  loadError: 'bed-tags-load-error-test-id',
  empty: 'bed-tags-empty-test-id',
  updating: 'bed-tags-updating-test-id',
} as const;

/** The type-ahead suggests tags only from this many typed characters (legacy `min-length="2"`, FR-TAG-006). */
export const MIN_TAG_QUERY_LENGTH = 2;

/** HTTP status that is shown as the permission message (FR-TAG-012, FR-TAG-019). */
export const HTTP_FORBIDDEN = 403;
