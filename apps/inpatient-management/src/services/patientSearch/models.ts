/** Query parameters of the lucene patient search used by the "All" queue (FR-QUEUE-021). */
export interface PatientLuceneParams {
  filterOnAllIdentifiers: true;
  q: string;
  /** Always the first page: the search is never paged. */
  startIndex: 0;
  identifier: string;
  loginLocationUuid: string;
  attributeToFilterOut?: string;
  attributeValueToFilterOut?: string;
}

/** Response of the lucene search; only `pageOfResults` is consumed (the rest of the envelope is undetermined, OQ-QUEUE-06). */
export interface PatientLuceneResponse {
  pageOfResults?: Array<Record<string, unknown>>;
}

/** `filterOutAttributeForAllSearch[0]` of `ipd/app.json`: patients with this attribute value are left out. */
export interface PatientSearchFilterOut {
  attrName: string;
  attrValue: string;
}

export interface PatientSearchArgs {
  term: string;
  loginLocationUuid: string;
  filterOut?: PatientSearchFilterOut;
}
