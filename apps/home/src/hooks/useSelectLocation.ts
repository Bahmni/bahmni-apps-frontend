import {
  AUDIT_LOG_EVENT_DETAILS,
  BAHMNI_USER_LOCATION_COOKIE,
  dispatchAuditEvent,
  getCurrentUser,
  HOME_ROUTE_PATH,
  saveUserLocation,
  setCookie,
  updateSessionLocation,
  type AuditEventType,
  type UserLocation,
} from '@bahmni/services';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

/**
 * Persists the chosen login location and continues to Home, in the strict
 * order the AC requires:
 * 1. `updateSessionLocation` — must succeed; a failure rejects the mutation,
 *    leaving the selection in place for a retry (AC 8) and never navigates.
 * 2. The `bahmni.user.location` cookie LocationProvider/LocationSelector
 *    read, so the rest of the app sees the new location immediately.
 * 3. `saveUserLocation` — best-effort; its failure must not block the flow.
 * 4. An audit event (success, or failure with the username) — best-effort,
 *    must never block or fail the flow either.
 * Only a failed step 1 is treated as a failure overall.
 */
export const useSelectLocation = (username: string) => {
  const navigate = useNavigate();

  const mutation = useMutation({
    mutationFn: async (location: UserLocation): Promise<void> => {
      await updateSessionLocation(location.uuid);

      try {
        setCookie(
          BAHMNI_USER_LOCATION_COOKIE,
          encodeURIComponent(
            JSON.stringify({ name: location.name, uuid: location.uuid }),
          ),
        );
      } catch {
        // Setting the cookie is best-effort (e.g. restrictive cookie
        // contexts) and must not block the flow once the session update
        // itself has already succeeded.
      }

      const user = await getCurrentUser().catch(() => null);
      if (user?.uuid) {
        try {
          await saveUserLocation(user.uuid, location);
        } catch {
          // Saving the preference is best-effort and must not block the flow.
        }
      }

      try {
        dispatchAuditEvent({
          eventType: AUDIT_LOG_EVENT_DETAILS.USER_LOGIN_LOCATION_SUCCESS
            .eventType as AuditEventType,
          module: AUDIT_LOG_EVENT_DETAILS.USER_LOGIN_LOCATION_SUCCESS.module,
        });
      } catch {
        // Auditing must never block or fail the selection.
      }
    },
    onSuccess: () => navigate(HOME_ROUTE_PATH, { replace: true }),
    onError: () => {
      try {
        dispatchAuditEvent({
          eventType: AUDIT_LOG_EVENT_DETAILS.USER_LOGIN_LOCATION_FAILED
            .eventType as AuditEventType,
          messageParams: { userName: username },
          module: AUDIT_LOG_EVENT_DETAILS.USER_LOGIN_LOCATION_FAILED.module,
        });
      } catch {
        // Auditing must never block or fail the selection.
      }
    },
  });

  return {
    selectLocation: (location: UserLocation) => {
      if (!mutation.isPending) {
        mutation.mutate(location);
      }
    },
    isSelecting: mutation.isPending,
    isError: mutation.isError,
    resetError: mutation.reset,
  };
};
