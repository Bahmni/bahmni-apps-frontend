import { EpisodeOfCare } from 'fhir/r4';

export interface EpisodeOfCareDataType {
  visitUuids: string[];
  encounterUuids: string[];
}

export type EpisodesOfCareByPatient = Record<string, EpisodeOfCare[]>;
