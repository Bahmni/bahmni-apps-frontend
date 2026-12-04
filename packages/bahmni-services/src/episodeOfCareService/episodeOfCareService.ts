import { Bundle, Encounter, EpisodeOfCare } from 'fhir/r4';
import { get } from '../api';
import {
  EOC_BY_PATIENTS_URL,
  EOC_BY_UUID_URL,
  EOC_ENCOUNTERS_URL,
  PATIENT_REFERENCE_PREFIX,
} from './constants';
import { EpisodeOfCareDataType, EpisodesOfCareByPatient } from './models';

/**
 * Fetches encounters for Episode-of-Care UUIDs and extracts visit and encounter UUIDs
 * @param eocUuids - Array of EOC UUIDs or single EOC UUID
 * @returns Promise resolving to object with visit UUIDs and encounter UUIDs
 */
export async function getEncountersAndVisitsForEOC(
  eocUuids: string[],
): Promise<EpisodeOfCareDataType> {
  const ids = eocUuids.join(',');
  const bundle = await get<Bundle>(EOC_ENCOUNTERS_URL(ids));

  if (bundle.total === 0) {
    throw new Error(
      'No episode of care found for the provided UUIDs: ' + eocUuids.join(', '),
    );
  }

  const encounters =
    bundle.entry
      ?.filter((entry) => entry.resource?.resourceType === 'Encounter')
      ?.map((entry) => entry.resource as Encounter) ?? [];

  const visitUuidsSet = new Set<string>();
  const encounterUuids: string[] = [];

  encounters.forEach((encounter) => {
    if (encounter.id) {
      encounterUuids.push(encounter.id);
    }

    const visitId = encounter.partOf?.reference?.split('/')[1];
    if (visitId) {
      visitUuidsSet.add(visitId);
    }
  });

  const visitUuids = Array.from(visitUuidsSet);

  return { visitUuids, encounterUuids };
}

export async function getEpisodeOfCare(
  episodeUUID: string,
): Promise<EpisodeOfCare> {
  return await get<EpisodeOfCare>(`${EOC_BY_UUID_URL(episodeUUID)}`);
}

export async function getEpisodesOfCareByPatientIds(
  patientUuids: string[],
): Promise<EpisodesOfCareByPatient> {
  if (patientUuids.length === 0) return {};

  const bundle = await get<Bundle<EpisodeOfCare>>(
    EOC_BY_PATIENTS_URL(patientUuids.join(',')),
  );

  const groupedByPatient: EpisodesOfCareByPatient = {};
  bundle.entry?.forEach(({ resource }) => {
    if (resource?.resourceType !== 'EpisodeOfCare') return;
    const patientUuid = resource.patient?.reference?.replace(
      PATIENT_REFERENCE_PREFIX,
      '',
    );
    if (!patientUuid) return;
    groupedByPatient[patientUuid] = [
      ...(groupedByPatient[patientUuid] ?? []),
      resource,
    ];
  });
  return groupedByPatient;
}
