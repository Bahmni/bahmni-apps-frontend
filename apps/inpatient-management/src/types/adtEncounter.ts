/** What the admit chain consumes of the encounter response; the extra fields are dropped. */
export interface AdmitResponse {
  encounterUuid: string;
  visitUuid: string;
  patientUuid: string;
}

/** The same uuids for a saved DISCHARGE encounter. */
export type DischargeResult = AdmitResponse;
