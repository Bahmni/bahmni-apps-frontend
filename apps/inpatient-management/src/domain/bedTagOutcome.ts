import { HTTP_FORBIDDEN } from '../constants/bedTags';
import type {
  TagOperation,
  TagUpdateResult,
  TagUpdateSummary,
} from '../types/bedTag';

const nameOf = (operation: TagOperation): string =>
  operation.kind === 'add' ? operation.tag.name : operation.map.bedTag.name;

/**
 * Reads an Update result (FR-TAG-011/012/014): no operation is `noChange`, nothing failed is `success`, otherwise
 * `failed` with one line per failure, the partial-success flag (something succeeded AND something failed) and the
 * permission flag (an HTTP 403). The server's own text is never kept (AD-12).
 */
export const summarizeTagUpdate = (
  result: TagUpdateResult,
): TagUpdateSummary => {
  const failures = result.failed.map(({ operation }) => ({
    operation,
    messageKey:
      operation.kind === 'add'
        ? 'INPATIENT_TAG_ADD_FAILED'
        : 'INPATIENT_TAG_REMOVE_FAILED',
    name: nameOf(operation),
  }));
  const attempted = result.succeeded.length + result.failed.length;
  let outcome: TagUpdateSummary['outcome'] = 'failed';
  if (attempted === 0) outcome = 'noChange';
  else if (result.failed.length === 0) outcome = 'success';
  return {
    outcome,
    failures,
    hasPermissionDenied: result.failed.some(
      ({ status }) => status === HTTP_FORBIDDEN,
    ),
    hasPartialSuccess: result.succeeded.length > 0 && failures.length > 0,
  };
};
