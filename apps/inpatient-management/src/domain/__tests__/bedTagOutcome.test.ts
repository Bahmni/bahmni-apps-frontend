import type {
  BedTag,
  TagOperation,
  TagOperationFailure,
  TagUpdateResult,
} from '../../types/bedTag';
import { summarizeTagUpdate } from '../bedTagOutcome';

const strict: BedTag = { id: 3, uuid: 'uuid-strict', name: 'Strict Isolation' };
const lost: BedTag = { id: 1, uuid: 'uuid-lost', name: 'Lost' };

const add: TagOperation = { kind: 'add', tag: strict };
const remove: TagOperation = {
  kind: 'remove',
  map: { uuid: 'map-lost', bedTag: lost },
};
const failure = (
  operation: TagOperation,
  status?: number,
): TagOperationFailure => ({
  operation,
  ...(status !== undefined && { status }),
});

const result = (
  succeeded: TagOperation[],
  failed: TagOperationFailure[],
): TagUpdateResult => ({ succeeded, failed });

describe('summarizeTagUpdate', () => {
  it('FR-TAG-014: no operation at all is noChange', () => {
    expect(summarizeTagUpdate(result([], []))).toEqual({
      outcome: 'noChange',
      failures: [],
      hasPermissionDenied: false,
      hasPartialSuccess: false,
    });
  });

  it('FR-TAG-011: every operation fulfilled is success', () => {
    expect(summarizeTagUpdate(result([add, remove], [])).outcome).toBe(
      'success',
    );
  });

  it('FR-TAG-012: each failure becomes one line with the add or remove key and the tag name', () => {
    const summary = summarizeTagUpdate(
      result([], [failure(add, 500), failure(remove, 404)]),
    );
    expect(summary.outcome).toBe('failed');
    expect(summary.failures).toEqual([
      {
        operation: add,
        messageKey: 'INPATIENT_TAG_ADD_FAILED',
        name: 'Strict Isolation',
      },
      {
        operation: remove,
        messageKey: 'INPATIENT_TAG_REMOVE_FAILED',
        name: 'Lost',
      },
    ]);
  });

  it('FR-TAG-012: the partial-success line needs something that succeeded AND something that failed', () => {
    expect(
      summarizeTagUpdate(result([remove], [failure(add, 500)]))
        .hasPartialSuccess,
    ).toBe(true);
    expect(
      summarizeTagUpdate(result([], [failure(add, 500), failure(remove, 500)]))
        .hasPartialSuccess,
    ).toBe(false);
    expect(summarizeTagUpdate(result([add], [])).hasPartialSuccess).toBe(false);
  });

  it('FR-TAG-012 / FR-TAG-019: the permission line is set only for a 403', () => {
    expect(
      summarizeTagUpdate(result([], [failure(add, 403)])).hasPermissionDenied,
    ).toBe(true);
    expect(
      summarizeTagUpdate(result([], [failure(add, 500), failure(remove)]))
        .hasPermissionDenied,
    ).toBe(false);
  });
});
