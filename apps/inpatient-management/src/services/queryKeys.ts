/**
 * Registry of TanStack Query keys of the app (spec 002 FR-DATA-029 extends it).
 * Keys hold only uuids, ids and names of non-patient entities, never PII (R-21).
 */
export const inpatientKeys = {
  config: ['inpatient', 'config'] as string[],
};
