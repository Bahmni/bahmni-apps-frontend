import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getTagEditInvalidationKeys } from '../constants/queryKeys';
import { runTagOperations } from '../services/bedTagOperations';
import type { TagUpdateResult, UpdateBedTagsInput } from '../types/bedTag';

/**
 * The ONE mutation of a bed tag Update (FR-TAG-010/013): sends the delta and returns the per-tag outcome. Whatever the
 * outcome, the ward layout and the room lists are refetched once; the returned promise keeps `isPending` true until the
 * active refetches settle. An Update without any change sends nothing and refetches nothing (FR-TAG-014). Notifications
 * are the caller's, raised from the awaited result.
 */
export const useUpdateBedTags = () => {
  const queryClient = useQueryClient();
  return useMutation<TagUpdateResult, Error, UpdateBedTagsInput>({
    mutationFn: runTagOperations,
    // Partial success is a normal outcome of independent writes, so refetch on success AND on failure.
    onSettled: (result, _error, { wardUuid }) => {
      // Skip only when the run is KNOWN to have sent nothing; a run that failed before reporting still refetches.
      const nothingSent =
        result !== undefined &&
        result.succeeded.length + result.failed.length === 0;
      if (nothingSent) return undefined;
      return Promise.all(
        getTagEditInvalidationKeys(wardUuid).map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
};
