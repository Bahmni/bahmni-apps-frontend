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
