export interface IpdDetails {
  uuid: string;
  date: string | number | null;
  provider: string | null;
  notes: string | null;
}

/** There is no `dateCompleted` property (DEF-DATA-07); the names below are the real ones. */
export interface VisitSummary {
  uuid: string;
  visitType: string;
  startDateTime: string | number | null;
  stopDateTime: string | number | null;
  admissionDetails: IpdDetails | null;
  dischargeDetails: IpdDetails | null;
}

export interface ActiveVisit {
  uuid: string;
  visitTypeName: string | null;
  startDatetime: string | null;
  stopDatetime: string | null;
  locationUuid: string | null;
}

/** Raw shapes (private to the service folder). */
export interface RawVisitList {
  results?: Array<{
    uuid: string;
    startDatetime?: string | null;
    stopDatetime?: string | null;
    visitType?: { name?: string | null; display?: string | null } | null;
    location?: { uuid?: string | null } | null;
  }>;
}

export interface RawIpdDetails {
  uuid?: string | null;
  date?: string | number | null;
  provider?: string | null;
  notes?: string | null;
}

export interface RawVisitSummary {
  uuid?: string | null;
  visitType?: string | null;
  startDateTime?: string | number | null;
  stopDateTime?: string | number | null;
  admissionDetails?: RawIpdDetails | null;
  dischargeDetails?: RawIpdDetails | null;
}
