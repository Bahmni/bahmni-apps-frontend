import { formatLegacyUrl, resolveLegacyUrl } from './legacyUrl';

/** Why the patient-dashboard link may not be opened (spec 009 FR-LINK-006/008, data-model.md). */
export type DashboardLinkReason =
  | 'missing-patient'
  | 'unresolved-token'
  | 'no-active-visit'
  | 'unsafe-url';

/** Where the patient-dashboard link goes, or why it is refused; the reason picks the notification of the caller. */
export type DashboardLinkTarget =
  | { kind: 'open'; href: string }
  | { kind: 'refused'; reason: DashboardLinkReason };

/**
 * Resolves the configured `patientForwardUrl` for a patient and visit: the tokens are filled in and the result is
 * resolved against the legacy app, refusing an empty patient, a token without a value, a missing visit and any
 * url that is not a same-origin http(s) target (spec 009 FR-LINK-004..008).
 */
export const buildPatientDashboardLink = (
  patientForwardUrl: string,
  patientUuid: string,
  visitUuid: string,
  origin: string,
): DashboardLinkTarget => {
  if (!patientUuid) {
    return { kind: 'refused', reason: 'missing-patient' };
  }

  const { url, unresolved } = formatLegacyUrl(patientForwardUrl, {
    patientUuid,
    visitUuid,
  });
  if (unresolved.length > 0) {
    return { kind: 'refused', reason: 'unresolved-token' };
  }
  if (visitUuid === '') {
    return { kind: 'refused', reason: 'no-active-visit' };
  }

  const target = resolveLegacyUrl(url, origin);
  return target
    ? { kind: 'open', href: target.href }
    : { kind: 'refused', reason: 'unsafe-url' };
};
