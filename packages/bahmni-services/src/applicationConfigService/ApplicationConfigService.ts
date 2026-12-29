import { get } from '../api';
import type { AppSettingsResponse } from '../patientService/models';
import { APP_SETTINGS_URL, AUDIT_LOG_APP_PROPERTY } from './constants';

// Cache for app properties, keyed by module + property
const appPropertyCache = new Map<string, string | null>();

/**
 * Read a global property from the module-scoped Bahmni app settings endpoint.
 * Returns the raw value as a string, or null when the property is not set.
 * @param property - The global property name
 * @param module - The Bahmni module that owns the property (e.g. 'core', 'commons')
 * @returns Promise<string | null>
 */
export const getAppPropertyValue = async (
  property: string,
  module: string,
): Promise<string | null> => {
  const settings = await get<AppSettingsResponse>(APP_SETTINGS_URL(module));
  const value = settings?.find(
    (setting) => setting.property === property,
  )?.value;
  return value ? String(value) : null;
};

/**
 * Get app property value from OpenMRS
 * @param property - The app property name
 * @param module - The Bahmni module that owns the property
 * @returns Promise<string | null>
 */
/**
 * Don't use `getAppProperty` directly in components,
 * use property specific accessors instead
 * eg.,isAuditLogEnabled
 */
export const getAppProperty = async (
  property: string,
  module: string,
): Promise<string | null> => {
  const cacheKey = `${module}:${property}`;
  if (appPropertyCache.has(cacheKey)) {
    return appPropertyCache.get(cacheKey) ?? null;
  }
  const value = await getAppPropertyValue(property, module);
  appPropertyCache.set(cacheKey, value);
  return value;
};

/**
 * Check if audit logging is enabled
 * @returns Promise<boolean>
 */
export const isAuditLogEnabled = async (): Promise<boolean> => {
  const value = await getAppProperty(AUDIT_LOG_APP_PROPERTY, 'commons');
  return value === 'true';
};
