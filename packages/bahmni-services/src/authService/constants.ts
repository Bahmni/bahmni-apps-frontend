// Translation key (home app) the login page maps to "Invalid username or
// password". Thrown by login() instead of the raw server message so the page
// never has to inspect HTTP details to decide what to tell the user.
export const LOGIN_INVALID_CREDENTIALS_ERROR_KEY =
  'HOME_LOGIN_ERROR_INVALID_CREDENTIALS';

// Matches the legacy AngularJS login, which kept the bahmni.user cookie for a
// week.
export const BAHMNI_USER_COOKIE_EXPIRY_DAYS = 7;
