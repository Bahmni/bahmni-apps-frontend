/** A timestamp as the visits API sends it: an ISO string or epoch milliseconds. */
type Timestamp = string | number | null;

export interface IpdDetails {
  uuid: string;
  date: Timestamp;
  provider: string | null;
  notes: string | null;
}

/** There is no `dateCompleted` property (DEF-DATA-07); the names below are the real ones. */
export interface VisitSummary {
  uuid: string;
  visitType: string;
  startDateTime: Timestamp;
  stopDateTime: Timestamp;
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
