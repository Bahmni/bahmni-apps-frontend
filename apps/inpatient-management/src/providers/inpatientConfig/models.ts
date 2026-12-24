export interface ColorForTag {
  name: string;
  color: string;
}

export interface InpatientConfig {
  wardListPrintEnabled: boolean;
  wardListPrintViewTemplateUrl?: string;
  wardListPrintAttributes: string[];
  wardListSqlSearchHandler?: string;
  defaultVisitType?: string;
  hideStartNewVisitPopUp: boolean;
  enableAutoConvertToIPDVisit: boolean;
  onAdmissionForwardTo?: string;
  onTransferForwardTo?: string;
  onDischargeForwardTo?: string;
  patientForwardUrl: string;
  enableIPDFeature: boolean;
  expectedDateOfDischarge: string;
  colorForTags: ColorForTag[];
  dashboard?: { conceptName?: string };
  conceptSetUI?: Record<
    string,
    { disableAddNotes?: boolean; allowFutureDates?: boolean }
  >;
  // Tolerated passthrough: later specs ignore these legacy features, but any site config must validate.
  ignoredTabularViewHeadings?: string[];
  identifierHeadings?: string[];
  preferExtraIdInSearchResults?: boolean;
  patientSearch?: {
    serializeSearch?: boolean;
    fetchDelay?: number;
    debounceSearch?: boolean;
  };
  iconAttribute?: {
    attrName?: string;
    attrValue?: string;
    icon?: string;
    iconStyle?: string;
  };
  filterOutAttributeForAllSearch?: Array<{
    attrName: string;
    attrValue: string;
  }>;
}

/** Shape of `apps/ipd/app.json`: the legacy `config` object is nested. */
export interface RawInpatientConfig {
  id?: string;
  extensionPoints?: unknown[];
  contextModel?: unknown;
  config?: Partial<InpatientConfig>;
}

export interface InpatientConfigContextType {
  inpatientConfig: InpatientConfig | null | undefined;
  isLoading: boolean;
  error: Error | null;
}
