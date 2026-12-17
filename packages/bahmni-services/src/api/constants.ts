import { BAHMNI_APP_BASE_PATH, LOGIN_ROUTE_PATH } from '../constants/app';

// Full browser path of the React login page, used for every redirect to login
// (401 responses, logout, missing privileges).
export const LEGACY_LOGIN_REDIRECT_PATH =
  BAHMNI_APP_BASE_PATH + LOGIN_ROUTE_PATH;

export const BINARY_RESPONSE_TYPES = ['blob'];
