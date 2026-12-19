import { LEGACY_PATIENT_FORWARD_URL } from '../constants/queue';
import { buildBedsPath } from '../constants/routes';
import { formatLegacyUrl, resolveLegacyUrl } from './legacyUrl';
import type { QueueRowView } from './mapQueueRow';

export type QueueNavigationTarget =
  | { kind: 'internal'; path: string }
  | { kind: 'url'; href: string }
  | {
      kind: 'refused';
      reason:
        | 'missing-uuid'
        | 'unresolved-token'
        | 'no-active-visit'
        | 'cross-origin';
    };

/**
 * Where activating a queue row goes (FR-QUEUE-026): the patient route of this app for an absent or the shipped
 * legacy `forwardUrl`; otherwise the configured link with its tokens filled in, refused when a token has no value,
 * the patient has no active visit, or the target is not a same-origin http(s) URL.
 */
export const resolveForwardUrl = (
  forwardUrl: string | undefined,
  row: Pick<QueueRowView, 'uuid' | 'activeVisitUuid'>,
  origin: string,
): QueueNavigationTarget => {
  if (!row.uuid) {
    return { kind: 'refused', reason: 'missing-uuid' };
  }
  if (!forwardUrl || forwardUrl === LEGACY_PATIENT_FORWARD_URL) {
    return { kind: 'internal', path: buildBedsPath({ patientUuid: row.uuid }) };
  }

  const { url, unresolved, empty } = formatLegacyUrl(forwardUrl, {
    patientUuid: row.uuid,
    visitUuid: row.activeVisitUuid ?? '',
    encounterUuid: 'active',
  });
  if (unresolved.length > 0) {
    return { kind: 'refused', reason: 'unresolved-token' };
  }
  if (empty.includes('visitUuid')) {
    return { kind: 'refused', reason: 'no-active-visit' };
  }

  const target = resolveLegacyUrl(url, origin);
  return target
    ? { kind: 'url', href: target.href }
    : { kind: 'refused', reason: 'cross-origin' };
};
