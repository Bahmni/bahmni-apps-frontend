export interface EncounterConfig {
  visitTypes: Record<string, string>;
  encounterTypes: Record<string, string>;
  orderTypes?: Record<string, string>;
  conceptData?: Record<string, { uuid: string; name: string }>;
}
