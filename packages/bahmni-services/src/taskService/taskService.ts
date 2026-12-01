import { Bundle, Task } from 'fhir/r4';
import { get } from '../api';
import { getNextPageUrl } from '../api/utils';
import { TASKS_URL } from './constants';

/**
 * Fetches all tasks for a given patient with optional filters, following the
 * bundle's `next` links so the caller always receives every page.
 * @param patientUuid - The UUID of the patient
 * @param basedOnReference - Optional reference to filter tasks (e.g., "ServiceRequest/uuid")
 * @param encounterUuids - Optional array of encounter UUIDs to filter tasks.
 *   An empty array means "no encounters", so no request is made.
 * @returns Promise resolving to a Bundle of Task resources (all pages merged)
 */
export async function getTasks(
  patientUuid?: string,
  basedOnReference?: string,
  encounterUuids?: string[],
): Promise<Bundle<Task>> {
  if (encounterUuids?.length === 0) {
    return { resourceType: 'Bundle', type: 'searchset', entry: [] };
  }

  const bundle = await get<Bundle<Task>>(
    TASKS_URL(patientUuid, basedOnReference, encounterUuids),
  );

  let nextUrl = getNextPageUrl(bundle);
  while (nextUrl) {
    const page = await get<Bundle<Task>>(nextUrl);
    bundle.entry = [...(bundle.entry ?? []), ...(page.entry ?? [])];
    nextUrl = getNextPageUrl(page);
  }
  return bundle;
}
