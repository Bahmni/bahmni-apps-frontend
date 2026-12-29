/** ADT notes observation of an encounter body. */
export interface AdtNotesObservationRequest {
  concept: { uuid: string; name: string; dataType: string };
  value: string;
  groupMembers: [];
}

/** Body of `bahmnicore/bahmniencounter` and `bahmnicore/visit/endVisitAndCreateEncounter`. */
export interface AdtEncounterRequest {
  patientUuid: string;
  encounterTypeUuid: string;
  visitTypeUuid: string;
  /** 0 or 1 item. */
  observations: AdtNotesObservationRequest[];
  locationUuid: string;
  /** Never empty. */
  providers: Array<{ uuid: string }>;
}

/** Body of `bahmnicore/discharge`: the encounter body without `visitTypeUuid` (the server keeps the open visit). */
export interface AdtDischargeRequest {
  patientUuid: string;
  encounterTypeUuid: string;
  /** 0 or 1 item. */
  observations: AdtNotesObservationRequest[];
  locationUuid: string;
  /** Never empty. */
  providers: Array<{ uuid: string }>;
}

/** What the encounter endpoints answer that callers read; the server sends more and any field may be absent. */
export interface AdtEncounterResponse {
  encounterUuid?: string | null;
  visitUuid?: string | null;
  patientUuid?: string | null;
}
