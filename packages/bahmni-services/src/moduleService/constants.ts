export const APPS_CONFIG_BASE_URL = '/bahmni_config/openmrs/apps';

/** The legacy `extension.json` of an app (an object map of extension entries; not the `v2/extension.json` of the modules). */
export const APP_EXTENSIONS_URL = (appName: string) =>
  `${APPS_CONFIG_BASE_URL}/${appName}/extension.json`;
