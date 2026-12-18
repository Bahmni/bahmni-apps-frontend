import { get } from '@bahmni/services';
import {
  ENCOUNTER_CONFIG_CALLER_CONTEXT,
  ENCOUNTER_CONFIG_URL,
} from './constants';
import type { EncounterConfig } from './models';

/** GET bahmnicore/config/bahmniencounter: the visit types and encounter types (name to uuid) of the site. */
export const getEncounterConfig = (): Promise<EncounterConfig> =>
  get<EncounterConfig>(ENCOUNTER_CONFIG_URL, {
    params: { callerContext: ENCOUNTER_CONFIG_CALLER_CONTEXT },
  });
