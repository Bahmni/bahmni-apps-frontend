import i18next from 'i18next';
import { get, post } from '../api';
import {
  BAHMNI_USER_COOKIE_NAME,
  BAHMNI_USER_LOCATION_COOKIE,
} from '../constants/app';
import {
  getCookieByName,
  decodeCookieValue,
  encodeValue,
  decodeValue,
} from '../utils';
import {
  USER_RESOURCE_URL,
  APP_SETTINGS_URL,
  DEFAULT_DATE_FORMAT_PROPERTY,
  ALLOWED_DOMAINS_PROPERTY,
  AVAILABLE_LOCATIONS_URL,
  SAVE_USER_LOCATION_URL,
  USER_PROPERTIES_URL,
  UPDATE_SESSION_LOCATION_URL,
  RECENT_COMMON_SEARCH_CRITERIA_KEY,
  DEFAULT_LOCALE_PROPERTY,
} from './constants';
import {
  UserResponse,
  User,
  UserLocation,
  AppSettingsResponse,
  LocationsResponse,
  RecentSearchCriteria,
} from './models';

export async function getCurrentUser(): Promise<User | null> {
  // Get username from cookie
  const encodedUsername = getCookieByName(BAHMNI_USER_COOKIE_NAME);
  if (!encodedUsername) {
    return null;
  }
  try {
    // Decode username from cookie value (handles URL encoding and quotes)
    const username = decodeCookieValue(encodedUsername);
    // Get User from REST API
    const userResponse = await get<UserResponse>(USER_RESOURCE_URL(username));
    if (!userResponse.results || userResponse.results.length === 0) {
      return null;
    }

    return userResponse.results[0];
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (_) {
    throw new Error(i18next.t('ERROR_FETCHING_USER_DETAILS'));
  }
}

/**
 * Fetches user's log in location details from the cache.
 * @returns The user's log in location if valid
 * @returns null if user location cookie not found or invalid
 * @throws Error when the user login location is null / invalid
 */
export const getUserLoginLocation = (): UserLocation => {
  const encodedUserLocation =
    getCookieByName(BAHMNI_USER_LOCATION_COOKIE) ?? null;
  if (!encodedUserLocation)
    throw new Error(i18next.t('ERROR_FETCHING_USER_LOCATION_DETAILS'));
  const userLocation: UserLocation = JSON.parse(
    decodeCookieValue(encodedUserLocation),
  );
  if (!userLocation.uuid)
    throw new Error(i18next.t('ERROR_FETCHING_USER_LOCATION_DETAILS'));
  return userLocation;
};

/**
 * Get default date format from Bahmni app settings (commons module)
 * @returns Promise<string | null> - The default date format string (e.g., 'dd/MM/yyyy') or null if not found
 */
export const getDefaultDateFormat = async (): Promise<string | null> => {
  const settings = await get<AppSettingsResponse>(APP_SETTINGS_URL('commons'));
  const dateFormatSetting = settings.find(
    (setting) => setting.property === DEFAULT_DATE_FORMAT_PROPERTY,
  );
  return dateFormatSetting?.value ?? null;
};

/**
 * Get the hostnames allowed to be embedded or to exchange messages with Bahmni,
 * from the `bahmni.duplicateCheckExtensions.allowedDomains` core app setting (comma separated)
 * @returns Promise<string[]> - Trimmed, lower-cased hostnames; empty when the setting is absent
 */
export const getAllowedDomains = async (): Promise<string[]> => {
  const settings = await get<AppSettingsResponse>(APP_SETTINGS_URL('core'));
  const value =
    settings.find((setting) => setting.property === ALLOWED_DOMAINS_PROPERTY)
      ?.value ?? '';
  return value
    .split(',')
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean);
};

/**
 * Fetches available locations with Login Location tag
 * @returns Promise<UserLocation[]> - Array of available locations
 * @throws Error when API call fails
 */
export const getAvailableLocations = async (): Promise<UserLocation[]> => {
  const response = await get<LocationsResponse>(AVAILABLE_LOCATIONS_URL);
  return response.results ?? [];
};

// OpenMRS may replace the whole userProperties map on update, so merge first.
// A caller that has just read the user passes its properties to skip the fetch.
const saveUserProperties = async (
  userUuid: string,
  properties: Record<string, string>,
  currentProperties?: Record<string, string>,
): Promise<void> => {
  const current =
    currentProperties ??
    (await get<Pick<User, 'userProperties'>>(USER_PROPERTIES_URL(userUuid)))
      ?.userProperties;
  await post(SAVE_USER_LOCATION_URL(userUuid), {
    userProperties: { ...current, ...properties },
  });
};

/**
 * Saves the user's location preference to the server
 * @param userUuid - The UUID of the user
 * @param location - The location object to save
 * @throws Error when the API call fails
 */
export const saveUserLocation = async (
  userUuid: string,
  location: UserLocation,
): Promise<void> => {
  await saveUserProperties(userUuid, { loginLocation: location.uuid });
};

/**
 * Saves the language the user logged in with as their `defaultLocale`, as the
 * legacy login does. OpenMRS takes the session locale from it and the Angular
 * apps choose concept names by it. Nothing is written when it is already saved.
 * Needs the bahmni.user cookie, which login sets.
 * @param locale - The locale code, e.g. `es` or `pt_BR`
 * @throws Error when fetching or saving the user fails
 */
export const saveUserDefaultLocale = async (locale: string): Promise<void> => {
  const user = await getCurrentUser();
  if (!user || user.userProperties?.[DEFAULT_LOCALE_PROPERTY] === locale) {
    return;
  }
  await saveUserProperties(
    user.uuid,
    { [DEFAULT_LOCALE_PROPERTY]: locale },
    user.userProperties,
  );
};

/**
 * Updates the OpenMRS server-side session with the selected location.
 * This ensures encounters and observations are attributed to the correct location.
 * @param locationUuid - The UUID of the location to set on the session
 * @throws Error when the API call fails
 */
export const updateSessionLocation = async (
  locationUuid: string,
): Promise<void> => {
  await post(UPDATE_SESSION_LOCATION_URL, { sessionLocation: locationUuid });
};

export const encodeSearchCriteria = <T>(
  criteria: RecentSearchCriteria<T>,
): string => encodeValue(JSON.stringify(criteria));

export const decodeSearchCriteria = <T = unknown>(
  value: string | undefined,
): RecentSearchCriteria<T> | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(decodeValue(value));
    if (
      parsed?.version !== 1 ||
      typeof parsed.payload?.entity !== 'string' ||
      !parsed.payload.criteria
    ) {
      return null;
    }
    return parsed as RecentSearchCriteria<T>;
  } catch {
    return null;
  }
};

export const saveRecentSearchCriteria = async <T>(
  userUuid: string,
  payload: RecentSearchCriteria<T>['payload'],
): Promise<void> => {
  await saveUserProperties(userUuid, {
    [RECENT_COMMON_SEARCH_CRITERIA_KEY]: encodeSearchCriteria({
      version: 1,
      savedAt: new Date().toISOString(),
      payload,
    }),
  });
};

export const clearRecentSearchCriteria = async (
  userUuid: string,
): Promise<void> => {
  await saveUserProperties(userUuid, {
    [RECENT_COMMON_SEARCH_CRITERIA_KEY]: '',
  });
};

export const getRecentSearchCriteria = <T = unknown>(
  user: User,
): RecentSearchCriteria<T> | null =>
  decodeSearchCriteria<T>(
    user.userProperties?.[RECENT_COMMON_SEARCH_CRITERIA_KEY],
  );
