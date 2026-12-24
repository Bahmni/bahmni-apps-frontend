import { assignBedTag, unassignBedTag } from '@bahmni/services';
import { computeTagDelta } from '../domain/bedTags';
import { mapInpatientError } from '../domain/errors';
import type {
  TagOperation,
  TagOperationFailure,
  TagUpdateResult,
  UpdateBedTagsInput,
} from '../types/bedTag';

const send = (operation: TagOperation, bedId: number): Promise<unknown> =>
  operation.kind === 'remove'
    ? unassignBedTag(operation.map.uuid)
    : assignBedTag({ bedId, bedTagId: operation.tag.id });

/**
 * Sends every change of one Update together (FR-TAG-010): one DELETE per map to remove, one POST per tag to add.
 * All are attempted and none aborts another; a rejection is returned with its HTTP status, never thrown, so a partial
 * success is representable. The response of a POST is not read (its `bedTag` is unusable, E19).
 */
export const runTagOperations = async (
  input: UpdateBedTagsInput,
): Promise<TagUpdateResult> => {
  const { toAdd, toRemove } = computeTagDelta(input.currentMaps, input.draft);
  const operations: TagOperation[] = [
    ...toRemove.map((map): TagOperation => ({ kind: 'remove', map })),
    ...toAdd.map((tag): TagOperation => ({ kind: 'add', tag })),
  ];
  const settled = await Promise.allSettled(
    operations.map((operation) => send(operation, input.bedId)),
  );
  const succeeded: TagOperation[] = [];
  const failed: TagOperationFailure[] = [];
  settled.forEach((outcome, index) => {
    const operation = operations[index];
    if (outcome.status === 'fulfilled') {
      succeeded.push(operation);
      return;
    }
    failed.push({
      operation,
      status: mapInpatientError(outcome.reason).status,
    });
  });
  return { succeeded, failed };
};
