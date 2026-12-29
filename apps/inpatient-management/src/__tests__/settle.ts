import { strictEqual } from 'node:assert';
import type { QueryClient } from '@tanstack/react-query';
import { act, waitFor } from '@testing-library/react';

/**
 * Waits until the queries of `client` have settled, so no data update lands after the test's last assertion
 * (React's "not wrapped in act(...)" warning). `pending` queries are expected to stay in flight on purpose
 * (a promise that never resolves, to hold a loading state). `strictEqual`, not `expect`: the library typecheck has no Jest types.
 */
export const settleQueries = (
  client: QueryClient,
  pending = 0,
): Promise<void> => waitFor(() => strictEqual(client.isFetching(), pending));

/** For trees whose query client is not reachable: lets the resolved promises and notifications flush inside `act`. */
export const flushUpdates = (): Promise<void> =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
