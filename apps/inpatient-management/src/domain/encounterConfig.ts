import type { EncounterConfig } from '../types/encounterConfig';

export type AdtEncounterType = 'ADMISSION' | 'TRANSFER' | 'DISCHARGE';

/** An own string entry of a name-to-uuid map, `null` otherwise: `__proto__`, `constructor` or `toString` are not names (R-53). */
const ownUuid = (
  map: Record<string, string> | undefined,
  name: string,
): string | null => {
  if (!map || !Object.prototype.hasOwnProperty.call(map, name)) return null;
  const uuid = map[name];
  return typeof uuid === 'string' && uuid.length > 0 ? uuid : null;
};

/** Uuid of an ADT encounter type, case-sensitive, `null` when the configuration lacks it (FR-DATA-023). */
export const getEncounterTypeUuid = (
  config: EncounterConfig,
  name: AdtEncounterType,
): string | null => ownUuid(config.encounterTypes, name);

/** Uuid of a visit type by its exact name, `null` when unknown. */
export const getVisitTypeUuid = (
  config: EncounterConfig,
  name: string,
): string | null => ownUuid(config.visitTypes, name);
