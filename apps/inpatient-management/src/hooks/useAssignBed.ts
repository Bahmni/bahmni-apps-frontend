import { assignBed } from '@bahmni/services';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getAdtInvalidationKeys } from '../constants/queryKeys';
import { toBedDetails } from '../domain/mappers/bedMapper';
import type { AssignBedRequest } from '../types/bed';
import { useMutationErrorNotification } from './useMutationErrorNotification';

/**
 * Assigns a bed for simple callers. On success exactly the ADT key set is invalidated (nothing is patched by hand);
 * on failure one localized notification is raised. The caller's disabled state, driven by `isPending`, is the only
 * double-submit protection (FR-DATA-014).
 */
export const useAssignBed = () => {
  const queryClient = useQueryClient();
  const onError = useMutationErrorNotification();
  return useMutation({
    mutationFn: async (request: { bedId: number } & AssignBedRequest) =>
      toBedDetails(await assignBed(request)),
    onSuccess: (bed, { bedId, patientUuid }) =>
      Promise.all(
        getAdtInvalidationKeys({
          patientUuid,
          // A bed mapped directly on a ward has that ward as its physical location and the ward's parent as `wardUuid` (DEF-DATA-24).
          wardUuids: [bed.wardUuid, bed.physicalLocationUuid],
          bedIds: [bedId],
          roomNames: bed.roomName ? [bed.roomName] : undefined,
        }).map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
    onError,
  });
};
