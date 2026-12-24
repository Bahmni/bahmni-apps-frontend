import { useTranslation } from '@bahmni/services';
import { useNotification } from '@bahmni/widgets';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import {
  DASHBOARD_LINK_LOOKUP_ERROR_KEY,
  DASHBOARD_LINK_REASON_KEYS,
  DASHBOARD_LINK_TITLE_KEY,
} from '../constants/dashboardLink';
import { inpatientKeys } from '../constants/queryKeys';
import { buildPatientDashboardLink } from '../domain/patientDashboardLink';
import { pickVisitAtLocation } from '../domain/visit';
import { useInpatientConfig } from '../providers/inpatientConfig';
import { INPATIENT_CONFIG_DEFAULTS } from '../providers/inpatientConfig/constants';
import { activeVisitsQueryOptions } from '../services/activeVisitsQuery';
import type { ActiveVisit } from '../types/visit';
import { useActiveVisitsAtLocation } from './useActiveVisitsAtLocation';
import { useVisitLocation } from './useVisitLocation';

/** The configured url, or the legacy default when the value is absent or empty (EL4). */
const withLegacyDefault = (url: string | undefined): string =>
  url !== undefined && url !== ''
    ? url
    : INPATIENT_CONFIG_DEFAULTS.patientForwardUrl;

interface OpenerDeps {
  patientUuid: string;
  configuredUrl: string;
  queryClient: QueryClient;
  knownLocationUuid: string | undefined;
  refetchLocation: () => Promise<{ data?: { uuid: string } }>;
  notify: (messageKey: string) => void;
}

/**
 * The visit uuid the dashboard link opens, resolving the visit location and the visits when they are not cached
 * yet; `undefined` when the lookup failed (the caller raises the notification). A click while the location failed
 * refetches it, so the next click retries (FR-LINK-010, BM-LINK-07).
 */
const resolveVisitUuid = async ({
  patientUuid,
  queryClient,
  knownLocationUuid,
  refetchLocation,
}: OpenerDeps): Promise<string | undefined> => {
  // `refetch()` resolves with an error result instead of rejecting (the query sets no `throwOnError`).
  const location = knownLocationUuid ?? (await refetchLocation()).data?.uuid;
  if (location === undefined) return undefined;

  try {
    const visits = await queryClient.fetchQuery(
      activeVisitsQueryOptions(patientUuid),
    );
    return pickVisitAtLocation(visits, location)?.uuid ?? '';
  } catch {
    return undefined;
  }
};

/** The click handler: the cached lookup opens at once, otherwise the lookup is awaited, and refusals notify. */
const createDashboardOpener = (deps: OpenerDeps): (() => void) => {
  const { patientUuid, configuredUrl, queryClient, knownLocationUuid } = deps;

  const openFor = (visitUuid: string) => {
    const target = buildPatientDashboardLink(
      configuredUrl,
      patientUuid,
      visitUuid,
      globalThis.location.origin,
    );
    if (target.kind === 'open') {
      globalThis.open(target.href, '_blank', 'noopener,noreferrer');
    } else {
      deps.notify(DASHBOARD_LINK_REASON_KEYS[target.reason]);
    }
  };

  return () => {
    const cached = queryClient.getQueryData<ActiveVisit[]>(
      inpatientKeys.visits(patientUuid),
    );
    if (knownLocationUuid !== undefined && cached !== undefined) {
      openFor(pickVisitAtLocation(cached, knownLocationUuid)?.uuid ?? '');
      return;
    }
    void resolveVisitUuid(deps).then((visitUuid) => {
      if (visitUuid === undefined) {
        deps.notify(DASHBOARD_LINK_LOOKUP_ERROR_KEY);
        return;
      }
      openFor(visitUuid);
    });
  };
};

/**
 * The dashboard-link callback of the Patient Details panel (spec 009 FR-LINK-001..010): prefetches the visit lookup,
 * opens the resolved configured url in a new tab on click, and raises one notification when the lookup fails or the
 * url is refused. `undefined` when there is no patient, so the panel keeps the values as plain text.
 */
export const usePatientDashboardOpener = (
  patientUuid: string | undefined,
): (() => void) | undefined => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const { inpatientConfig } = useInpatientConfig();
  const queryClient = useQueryClient();
  // Mounted for its prefetch: the lookup is usually in the cache before the user clicks.
  useActiveVisitsAtLocation(patientUuid);
  const { data, refetch } = useVisitLocation();
  // Legacy `getConfigValue('patientForwardUrl') || default` (EL4): an empty configured value still opens the dashboard.
  const configuredUrl = withLegacyDefault(inpatientConfig?.patientForwardUrl);

  const notify = useCallback(
    (messageKey: string) =>
      addNotification({
        type: 'error',
        title: t(DASHBOARD_LINK_TITLE_KEY),
        message: t(messageKey),
      }),
    [addNotification, t],
  );

  return useMemo(
    () =>
      patientUuid === undefined
        ? undefined
        : createDashboardOpener({
            patientUuid,
            configuredUrl,
            queryClient,
            knownLocationUuid: data?.uuid,
            refetchLocation: refetch,
            notify,
          }),
    [configuredUrl, data?.uuid, notify, patientUuid, queryClient, refetch],
  );
};
