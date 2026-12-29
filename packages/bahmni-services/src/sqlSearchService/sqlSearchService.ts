import { get } from '../api';
import { BAHMNI_SQL_URL, FULL_REPRESENTATION } from '../constants/app';
import type { SqlSearchParams } from './models';

/** GET bahmnicore/sql: the rows of a configured site SQL search handler (`q`), with the given extra params. */
export const getSqlSearchRows = <T>(
  handler: string | undefined,
  params: SqlSearchParams = {},
): Promise<T[]> =>
  get<T[]>(BAHMNI_SQL_URL, {
    params: { q: handler, v: FULL_REPRESENTATION, ...params },
  });
