import type { VisitTypes } from '@bahmni/services';
import type { EncounterConfig } from '../../types/encounterConfig';

/** The encounter configuration of the site; a response without encounter types has none. */
export const toEncounterConfig = (raw: VisitTypes): EncounterConfig => ({
  ...raw,
  encounterTypes: raw.encounterTypes ?? {},
});
