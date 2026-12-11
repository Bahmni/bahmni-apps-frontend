import {
  BAHMNI_USER_LOCATION_COOKIE,
  dispatchAuditEvent,
  getCurrentUser,
  HOME_ROUTE_PATH,
  MODULE_LABELS,
  saveUserLocation,
  setCookie,
  updateSessionLocation,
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
export const useSelectLocation = (userName: string) => {
  const navigate = useNavigate();

  const mutation = useMutation({
    mutationFn: async (location: UserLocation): Promise<void> => {
      await updateSessionLocation(location.uuid);

      setCookie(
        BAHMNI_USER_LOCATION_COOKIE,
        encodeURIComponent(
          JSON.stringify({ name: location.name, uuid: location.uuid }),
        ),
      );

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
          eventType: 'USER_LOGIN_LOCATION_SUCCESS',
          module: MODULE_LABELS.LOGIN,
        });
      } catch {
        // Auditing must never block or fail the selection.
      }
    },
    onSuccess: () => navigate(HOME_ROUTE_PATH, { replace: true }),
    onError: () => {
      try {
        dispatchAuditEvent({
          eventType: 'USER_LOGIN_LOCATION_FAILED',
          messageParams: { userName },
          module: MODULE_LABELS.LOGIN,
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
  };
};
