import { Bundle, Location as FHIRLocation } from 'fhir/r4';
import { get } from '../api';
import {
  LOCATION_BY_TAG_URL,
  FHIR_LOCATION_BY_TAG_URL,
  FHIR_LOCATIONS_BY_IDS_URL,
} from './constants';
import { Location, LocationResponse, LocationsById } from './models';

/**
 * Fetches locations from OpenMRS filtered by a given tag
 * @param tag - The location tag to filter by (e.g. "Login Location")
 * @returns Promise resolving to an array of Location objects
 */
export async function getLocationByTag(tag: string): Promise<Location[]> {
  const response = await get<LocationResponse>(LOCATION_BY_TAG_URL(tag));
  return response.results ?? [];
}

/**
 * Fetches locations from FHIR API filtered by a given tag
 * @param tag - The location tag to filter by (e.g. "Appointment Location")
 * @returns Promise resolving to the raw FHIR Bundle response
 */
export async function getFHIRLocationsByTag(
  tag: string,
): Promise<Bundle<FHIRLocation>> {
  return await get<Bundle<FHIRLocation>>(FHIR_LOCATION_BY_TAG_URL(tag));
}

export async function getFHIRLocationsByUuids(
  uuids: string[],
): Promise<LocationsById> {
  if (uuids.length === 0) return {};

  const bundle = await get<Bundle<FHIRLocation>>(
    FHIR_LOCATIONS_BY_IDS_URL(uuids.join(',')),
  );

  const locations: LocationsById = {};
  bundle.entry?.forEach(({ resource }) => {
    if (resource?.resourceType === 'Location' && resource.id) {
      locations[resource.id] = resource;
    }
  });
  return locations;
}
