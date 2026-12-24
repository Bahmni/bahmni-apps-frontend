/** The template registered for the ward-list print (spec 009 FR-PRINT-009, docs/config-requests/009-ward-list-template). */
export const WARD_LIST_TEMPLATE_ID = 'WARD_LIST_V1';

/** Accessible name of the icon-only print control; the key is spec 004's (one key, one string). */
export const WARD_LIST_PRINT_LABEL_KEY = 'INPATIENT_BED_PRINT_ARIA';

/** The visually hidden reason shown next to the disabled control (FR-PRINT-010). */
export const WARD_LIST_NO_ROWS_KEY = 'INPATIENT_PRINT_NO_ROWS';

/**
 * Every key the print control (or the shared widget it renders) translates, so the locale-parity test can see
 * them: the icon label, the no-rows hint and the widget's own preparing/error texts (R-47).
 */
export const WARD_LIST_PRINT_I18N_KEYS = [
  WARD_LIST_PRINT_LABEL_KEY,
  WARD_LIST_NO_ROWS_KEY,
  'PRINT',
  'PRINT_MODAL_PREPARING_DOCUMENT',
  'PRINT_DOCUMENT_ERROR_TITLE',
  'PRINT_DOCUMENT_ERROR_MESSAGE',
];
