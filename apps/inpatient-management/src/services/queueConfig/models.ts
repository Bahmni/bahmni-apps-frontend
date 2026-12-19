/** One entry of `ipd/extension.json` (legacy shape: singular `requiredPrivilege`, nested `extensionParams`). */
export interface ExtensionEntry {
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
    /** Read and ignored (tabular view only). */
    view?: string;
    /** Read and ignored (no polling, DEF-QUEUE-03). */
    refreshTime?: number;
    [ignored: string]: unknown;
  };
  [other: string]: unknown;
}

export type QueueExtensionMap = Record<string, ExtensionEntry>;
