import type { SqlSearchParams } from '@bahmni/services';
import type {
  QueueContext,
  QueueDefinition,
  QueueRow,
} from '../../types/queue';

/** A row of the queue SQL handler; `hasBeenAdmitted` is the string `'true'` for some handlers and absent for others. */
export interface QueueRowResponse {
  uuid: string;
  name: string;
  identifier: string;
  activeVisitUuid?: string | null;
  hasBeenAdmitted?: boolean | string | null;
  [column: string]: unknown;
}

/** The SQL params of a queue: the login location, plus the provider and the extra params only when given. */
export const toQueueSqlParams = (
  definition: QueueDefinition,
  { loginLocationUuid, providerUuid }: QueueContext,
): SqlSearchParams => ({
  location_uuid: loginLocationUuid,
  ...(providerUuid !== undefined && { provider_uuid: providerUuid }),
  ...(definition.additionalParams !== undefined && {
    additionalParams: definition.additionalParams,
  }),
});

/** `hasBeenAdmitted` is a boolean whatever the SQL returns; a missing column means not admitted. */
export const toQueueRows = (rows: QueueRowResponse[]): QueueRow[] =>
  rows.map((row) => ({
    ...row,
    activeVisitUuid: row.activeVisitUuid ?? null,
    hasBeenAdmitted:
      row.hasBeenAdmitted === true || row.hasBeenAdmitted === 'true',
  }));
