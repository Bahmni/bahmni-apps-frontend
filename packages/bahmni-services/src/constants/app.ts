export const BASE_PATH = process.env.PUBLIC_URL ?? '/';
export const OPENMRS_FHIR_R4 = '/openmrs/ws/fhir2/R4';
export const OPENMRS_REST_V1 = '/openmrs/ws/rest/v1';
export const OPENMRS_REST_V2 = '/openmrs/ws/rest/v2';
export const BAHMNI_USER_COOKIE_NAME = 'bahmni.user';
export const BAHMNI_USER_LOCATION_COOKIE = 'bahmni.user.location';
export const LOGOUT_COOKIES = [
  BAHMNI_USER_COOKIE_NAME,
  BAHMNI_USER_LOCATION_COOKIE,
];
export const BAHMNI_APP_BASE_PATH = '/bahmni-v2';
// Router-relative home route, for in-app navigation under the distro
// `BrowserRouter`, which already applies the `BAHMNI_APP_BASE_PATH` basename.
export const HOME_ROUTE_PATH = '/home';
export const BAHMNI_HOME_PATH = BAHMNI_APP_BASE_PATH + HOME_ROUTE_PATH;
// The login page's path inside the home app's own routes, so the home route
// table and LOGIN_ROUTE_PATH below cannot drift apart.
export const LOGIN_ROUTE_SEGMENT = '/login';
// Router-relative route of the React login page, for the same reason as
// HOME_ROUTE_PATH.
export const LOGIN_ROUTE_PATH = HOME_ROUTE_PATH + LOGIN_ROUTE_SEGMENT;
// The location-selection page's path inside the home app's own routes, for
// the same reason as LOGIN_ROUTE_SEGMENT.
export const LOCATION_ROUTE_SEGMENT = '/location';
// Router-relative route of the React location page, for the same reason as
// HOME_ROUTE_PATH.
export const LOCATION_ROUTE_PATH = HOME_ROUTE_PATH + LOCATION_ROUTE_SEGMENT;
export const SESSION_URL = OPENMRS_REST_V1 + '/session';
export const VISIT_LOCATION_UUID =
  OPENMRS_REST_V1 + '/bahmnicore/visitLocation/';
// The SQL search endpoint (`GET bahmnicore/sql?q=<handler>`), used by `sqlSearchService`. It is NOT the
// `bahmnicore/sql/globalproperty` endpoint that BAH-11 removed from the frontends; global properties are read
// through APP_SETTINGS_URL below.
export const BAHMNI_SQL_URL = OPENMRS_REST_V1 + '/bahmnicore/sql';
/** The `v` parameter asking the REST framework for the full representation. */
export const FULL_REPRESENTATION = 'full';
// Module-scoped, allow-listed settings endpoint. Returns [{ property, value }].
export const APP_SETTINGS_URL = (module: string) =>
  OPENMRS_REST_V1 + `/bahmni/app/setting?module=${module}`;
export const BAHMNI_REPORTS_URL = '/bahmnireports';
