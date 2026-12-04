import { OPENMRS_FHIR_R4 } from '../constants/app';

export const EOC_ENCOUNTERS_URL = (episodeUuids: string) =>
  OPENMRS_FHIR_R4 +
  `/EpisodeOfCare?_revinclude=Encounter:episode-of-care&_id=${episodeUuids}`;

export const EOC_BY_UUID_URL = (episodeUuid: string) =>
  OPENMRS_FHIR_R4 + `/EpisodeOfCare/${episodeUuid}`;

export const EOC_BY_PATIENTS_URL = (patientUuids: string) =>
  OPENMRS_FHIR_R4 + `/EpisodeOfCare?patient=${patientUuids}`;

export const PATIENT_REFERENCE_PREFIX = 'Patient/';
