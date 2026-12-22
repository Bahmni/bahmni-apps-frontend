/** A timestamp as the visits API sends it: an ISO string or epoch milliseconds. */
type Timestamp = string | number | null;

export interface VisitType {
  name: string;
  uuid: string;
}

export interface VisitTypes {
  visitTypes: Record<string, string>;
  encounterTypes?: Record<string, string>;
  orderTypes?: Record<string, string>;
  conceptData?: Record<string, { uuid: string; name: string }>;
}

export interface VisitData {
  patient: string;
  visitType: string;
  location: string;
}

export interface VisitLocationResponse {
  uuid: string;
}

export interface ActiveVisitResult {
  uuid: string;
  visitType: { uuid: string; name: string };
  startDatetime: string;
  stopDatetime: string | null;
}

export interface ActiveVisit {
  results: ActiveVisitResult[];
}

/**
 * Minimal shape of the visit object returned by POST /visit.
 * Reuses the fields already modelled on ActiveVisitResult so the two stay in sync.
 */
export type CreatedVisit = Pick<ActiveVisitResult, 'uuid' | 'startDatetime'>;

/** One visit of `GET visit?patient=` in the open-visit representation; fields may be absent. */
export interface OpenVisitResponse {
  uuid: string;
  startDatetime?: string | null;
  stopDatetime?: string | null;
  visitType?: { name?: string | null; display?: string | null } | null;
  location?: { uuid?: string | null } | null;
}

export interface OpenVisitListResponse {
  results?: OpenVisitResponse[];
}

export interface IpdDetailsResponse {
  uuid?: string | null;
  date?: Timestamp;
  provider?: string | null;
  notes?: string | null;
}

/** Response of `GET bahmnicore/visit/summary`. */
export interface VisitSummaryResponse {
  uuid?: string | null;
  visitType?: string | null;
  startDateTime?: Timestamp;
  stopDateTime?: Timestamp;
  admissionDetails?: IpdDetailsResponse | null;
  dischargeDetails?: IpdDetailsResponse | null;
}
