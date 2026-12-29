import { queryClientConfig } from '../tanstackQuery';

describe('tanstackQuery config', () => {
  it('BM-SHELL-29: retries twice at most with a capped exponential delay (admin behaviour)', () => {
    const queries = queryClientConfig.defaultOptions?.queries;
    const retry = queries?.retry as (failureCount: number) => boolean;
    const retryDelay = queries?.retryDelay as (attemptIndex: number) => number;

    expect(retry(0)).toBe(true);
    expect(retry(1)).toBe(true);
    expect(retry(2)).toBe(false);
    expect(retryDelay(0)).toBe(1000);
    expect(retryDelay(1)).toBe(2000);
    expect(retryDelay(10)).toBe(30000);
  });
});
