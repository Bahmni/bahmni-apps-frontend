import { INPATIENT_APP_BASE_PATH, INPATIENT_ROUTES } from '../constants/routes';

export type ShellTabId = 'patient-queues' | 'bed-management';

/**
 * Router path (incl. the mount) for a route pattern or a mount-relative path, e.g.
 * `/ward-management/queues?x=1` -> `/inpatient-management/ward-management/queues?x=1`; `/` -> the mount itself.
 */
export const toAppPath = (routePath: string): string =>
  routePath === '/'
    ? INPATIENT_APP_BASE_PATH
    : `${INPATIENT_APP_BASE_PATH}${routePath}`;

/** Inverse of `toAppPath` for a router pathname: `/inpatient-management/ward-management/beds` -> `/ward-management/beds`. */
export const toRoutePath = (pathname: string): string => {
  if (pathname === INPATIENT_APP_BASE_PATH) {
    return '/';
  }
  return pathname.startsWith(`${INPATIENT_APP_BASE_PATH}/`)
    ? pathname.slice(INPATIENT_APP_BASE_PATH.length)
    : pathname;
};

const matchesSection = (pathname: string, section: string): boolean =>
  pathname === section || pathname.startsWith(`${section}/`);

/**
 * Tab selected for a router pathname (FR-SHELL-010). Derived from the path only:
 * the patient route lives under Bed Management (DEF-SHELL-07).
 */
export const getSelectedTabId = (pathname: string): ShellTabId | null => {
  if (matchesSection(pathname, INPATIENT_ROUTES.queues)) {
    return 'patient-queues';
  }
  if (matchesSection(pathname, INPATIENT_ROUTES.beds)) {
    return 'bed-management';
  }
  return null;
};

/**
 * True when `target` may be followed with a full-page navigation: a single-slash
 * path on this origin, or an absolute URL of the given origin (open-redirect guard).
 *
 * Paths are resolved with `new URL` like `resolveLegacyUrl` does, rather than checked with `startsWith`: browsers
 * normalise `\` to `/` (and drop tabs and newlines) before parsing, so `//host`, `/\host` and `/\t/host` are
 * cross-origin even though only the first two start with `//`.
 */
export const isSafeNavigationTarget = (
  target: string,
  origin: string,
): boolean => {
  if (target.startsWith('/')) {
    try {
      return new URL(target, origin).origin === origin;
    } catch {
      return false;
    }
  }
  try {
    return new URL(target).origin === origin;
  } catch {
    return false;
  }
};
