import { INPATIENT_ROUTES } from '../constants/routes';

export type ShellTabId = 'patient-queues' | 'bed-management';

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
 */
export const isSafeNavigationTarget = (
  target: string,
  origin: string,
): boolean => {
  if (target.startsWith('/')) {
    return !target.startsWith('//');
  }
  try {
    return new URL(target).origin === origin;
  } catch {
    return false;
  }
};
