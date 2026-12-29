/** One entry of an app `extension.json` (legacy shape: singular `requiredPrivilege`, nested `extensionParams`). */
export interface AppExtensionEntryResponse {
  id?: string;
  extensionPointId?: string;
  type?: string;
  label?: string;
  order?: number;
  requiredPrivilege?: string;
  extensionParams?: {
    searchHandler?: string;
    translationKey?: string;
    forwardUrl?: string;
    additionalParams?: string;
    searchColumns?: string[];
    view?: string;
    refreshTime?: number;
    [other: string]: unknown;
  };
  [other: string]: unknown;
}

/** The legacy `extension.json` of an app: an object map of extension entries. */
export type AppExtensionsResponse = Record<string, AppExtensionEntryResponse>;
