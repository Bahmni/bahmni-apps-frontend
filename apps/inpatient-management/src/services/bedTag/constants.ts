import { OPENMRS_REST_V1 } from '@bahmni/services';

export const BED_TAG_URL = `${OPENMRS_REST_V1}/bedTag`;
// The trailing slash is kept as observed LIVE; nothing may depend on it (FR-DATA-015).
export const BED_TAG_MAP_URL = `${OPENMRS_REST_V1}/bedTagMap/`;
export const bedTagMapUrl = (bedTagMapUuid: string) =>
  `${OPENMRS_REST_V1}/bedTagMap/${encodeURIComponent(bedTagMapUuid)}`;
