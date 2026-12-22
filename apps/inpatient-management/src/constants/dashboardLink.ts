import type { DashboardLinkReason } from '../domain/patientDashboardLink';

/** Title of every dashboard-link notification (spec 009 section 5.3). */
export const DASHBOARD_LINK_TITLE_KEY = 'INPATIENT_LINK_DASHBOARD_TITLE';

/** Message when the visit lookup (visits or the visit location) fails (FR-LINK-010). */
export const DASHBOARD_LINK_LOOKUP_ERROR_KEY =
  'INPATIENT_LINK_VISIT_LOOKUP_ERROR';

/**
 * The message of each refusal of `buildPatientDashboardLink`; `missing-patient` is unreachable from the panel
 * (no patient means no callback) but keeps the map total (FR-LINK-006/008).
 */
export const DASHBOARD_LINK_REASON_KEYS: Record<DashboardLinkReason, string> = {
  'missing-patient': 'INPATIENT_LINK_INVALID_URL',
  'unresolved-token': 'INPATIENT_LINK_INVALID_URL',
  'unsafe-url': 'INPATIENT_LINK_INVALID_URL',
  'no-active-visit': 'INPATIENT_LINK_NO_ACTIVE_VISIT',
};

/** Every key the opener chooses at run time, so the locale-parity test can see them (R-29). */
export const DASHBOARD_LINK_I18N_KEYS = [
  DASHBOARD_LINK_TITLE_KEY,
  DASHBOARD_LINK_LOOKUP_ERROR_KEY,
  ...Object.values(DASHBOARD_LINK_REASON_KEYS),
];
