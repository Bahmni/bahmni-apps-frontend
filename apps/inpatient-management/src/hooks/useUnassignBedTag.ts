import { useMutation, useQueryClient } from '@tanstack/react-query';
import { unassignBedTag } from '../services/bedTag';
import { getTagEditInvalidationKeys } from '../services/queryKeys';
import { useMutationErrorNotification } from './useMutationErrorNotification';

/** Removes a tag map from a bed of a ward; on success only that ward's detail and the room lists are refetched. */
export const useUnassignBedTag = (wardUuid: string) => {
  const queryClient = useQueryClient();
  const onError = useMutationErrorNotification();
  return useMutation({
    mutationFn: ({ bedTagMapUuid }: { bedTagMapUuid: string }) =>
      unassignBedTag(bedTagMapUuid),
    // A stale tab makes partial outcomes normal (a duplicate or an already removed tag), so refetch either way.
    onSettled: () =>
      Promise.all(
        getTagEditInvalidationKeys(wardUuid).map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
    onError,
  });
};
