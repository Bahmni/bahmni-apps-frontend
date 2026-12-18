import type { EncounterConfig } from '../services/encounterConfig/models';

export type AdtEncounterType = 'ADMISSION' | 'TRANSFER' | 'DISCHARGE';

/** Uuid of an ADT encounter type, case-sensitive, `null` when the configuration lacks it (FR-DATA-023). */
export const getEncounterTypeUuid = (
  config: EncounterConfig,
  name: AdtEncounterType,
): string | null => config.encounterTypes?.[name] ?? null;

/** Uuid of a visit type by its exact name, `null` when unknown. */
export const getVisitTypeUuid = (
  config: EncounterConfig,
  name: string,
): string | null => config.visitTypes?.[name] ?? null;
