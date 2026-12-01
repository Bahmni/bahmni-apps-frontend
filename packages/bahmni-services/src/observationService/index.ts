export {
  getPatientObservationsBundle,
  getPatientObservationsWithEncounterBundle,
  getPatientLatestObservations,
  getPatientObservations,
  getObservationsBundleByEncounterUuid,
  getObservationsBundleByEncounterUuids,
  groupObservationsByEncounter,
} from './observationService';
export type { EncounterGroup } from './observationService';
