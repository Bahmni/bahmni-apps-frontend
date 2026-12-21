export const BAHMNI_INPATIENT_MANAGEMENT_NAMESPACE = 'inpatient-management';

export const APP_ADT_PRIVILEGE = 'app:adt';
export const ASSIGN_BEDS_PRIVILEGE = 'Assign Beds';
export const EDIT_ADMISSION_LOCATIONS_PRIVILEGE = 'Edit Admission Locations';
export const EDIT_ENCOUNTERS_PRIVILEGE = 'Edit Encounters';
export const EDIT_BED_TAGS_PRIVILEGE = 'Edit Bed Tags';
/** Server privileges the tag-map writes and `GET bedTag` also need (spec 008 FR-TAG-021). */
export const GET_BED_TAGS_PRIVILEGE = 'Get Bed Tags';
export const GET_BEDS_PRIVILEGE = 'Get Beds';

/** The only spelling of the search parameter names used by the app. */
export const INPATIENT_SEARCH_PARAMS = {
  ward: 'ward',
  room: 'room',
  bed: 'bed',
  queue: 'queue',
} as const;

/** Deployment config read by the shell (format unchanged from the legacy bedmanagement app). */
export const INPATIENT_CONFIG_URL = '/bahmni_config/openmrs/apps/ipd/app.json';

/** Full-page target of the "IPD Care" rail item (legacy host route of the care view). */
export const IPD_CARE_URL = '/bahmni/bedmanagement/#/home/careViewDashboard';

/** Ids and icons of the left rail items. */
export const IPD_CARE_ITEM_ID = 'ipd-care';
export const WARD_MANAGEMENT_ITEM_ID = 'ward-management';
export const IPD_CARE_ICON = 'fa-stethoscope';
export const WARD_MANAGEMENT_ICON = 'fa-bed';

/** Error message `ActivePractitionerProvider` sets when the user has no active provider. */
export const NO_PROVIDER_ERROR_MESSAGE = 'ERROR_FETCHING_PRACTITIONERS_DETAILS';
