import { get } from '@bahmni/services';
import { FULL_REPRESENTATION, SQL_URL } from '../../constants/data';
import type { QueueContext, QueueDefinition, QueueRow } from './models';

interface RawQueueRow {
  uuid: string;
  name: string;
  identifier: string;
  activeVisitUuid?: string | null;
  hasBeenAdmitted?: boolean | string | null;
  [column: string]: unknown;
}

/**
 * GET bahmnicore/sql with the queue's search handler: the rows of one queue tab. `hasBeenAdmitted` is a boolean
 * (the SQL returns the string `'true'` for some handlers and no column at all for others).
 */
export const getQueueRows = async (
  definition: QueueDefinition,
  { loginLocationUuid, providerUuid }: QueueContext,
): Promise<QueueRow[]> => {
  const rows = await get<RawQueueRow[]>(SQL_URL, {
    params: {
      q: definition.searchHandler,
      v: FULL_REPRESENTATION,
      location_uuid: loginLocationUuid,
      ...(providerUuid !== undefined && { provider_uuid: providerUuid }),
      ...(definition.additionalParams !== undefined && {
        additionalParams: definition.additionalParams,
      }),
    },
  });
  return rows.map((row) => ({
    ...row,
    activeVisitUuid: row.activeVisitUuid ?? null,
    hasBeenAdmitted:
      row.hasBeenAdmitted === true || row.hasBeenAdmitted === 'true',
  }));
};
