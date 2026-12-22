import { INPATIENT_SEARCH_PARAMS } from './app';

/**
 * Path the distro mounts the app at (`distro/src/app/app.tsx`). React Router resolves a navigation target that
 * starts with `/` from the router root, not from this mount, so every `navigate()` / `<Navigate>` target MUST be
 * built with `toAppPath` (domain/navigation.ts). Same convention as the registration and appointments apps.
 */
export const INPATIENT_APP_BASE_PATH = '/inpatient-management';

/**
 * Route patterns for `<Route path>`, relative to the mount (`INPATIENT_APP_BASE_PATH`). Do not pass them
 * to `navigate()` directly: wrap them in `toAppPath`.
 */
export const INPATIENT_ROUTES = {
  root: '/',
  wardManagement: '/ward-management',
  queues: '/ward-management/queues',
  beds: '/ward-management/beds',
  bedById: '/ward-management/beds/bed/:bedId',
  bedByPatient: '/ward-management/beds/patient/:patientUuid',
} as const;

export interface BuildBedsPathArgs {
  wardUuid?: string;
  roomName?: string;
  bedId?: string | number;
  patientUuid?: string;
  /** Unrelated search params carried through unchanged. */
  search?: URLSearchParams;
}

const bedsPathname = ({ bedId, patientUuid }: BuildBedsPathArgs): string => {
  if (bedId !== undefined) {
    return `${INPATIENT_ROUTES.beds}/bed/${encodeURIComponent(String(bedId))}`;
  }
  if (patientUuid !== undefined) {
    return `${INPATIENT_ROUTES.beds}/patient/${encodeURIComponent(patientUuid)}`;
  }
  return INPATIENT_ROUTES.beds;
};

/**
 * Router path (and query) of the beds routes. `bedId` takes precedence over `patientUuid`;
 * `wardUuid` and `roomName` override the `ward` and `room` params of `search`.
 */
export const buildBedsPath = (args: BuildBedsPathArgs = {}): string => {
  const params = new URLSearchParams(args.search);
  if (args.wardUuid !== undefined) {
    params.set(INPATIENT_SEARCH_PARAMS.ward, args.wardUuid);
  }
  if (args.roomName !== undefined) {
    params.set(INPATIENT_SEARCH_PARAMS.room, args.roomName);
  }
  const query = params.toString();
  const querySuffix = query === '' ? '' : `?${query}`;
  return `${bedsPathname(args)}${querySuffix}`;
};
