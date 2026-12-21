import type { AdtNotesObservation } from '../bed/models';

/** Body of `bahmniencounter` and `endVisitAndCreateEncounter` (FR-ADMIT-022); shared with spec 007. */
export interface AdmitRequest {
  patientUuid: string;
  encounterTypeUuid: string;
  visitTypeUuid: string;
  /** 0 or 1 item. */
  observations: AdtNotesObservation[];
  locationUuid: string;
  /** Never empty. */
  providers: Array<{ uuid: string }>;
}

/** What the chain consumes of the encounter response; the extra fields are dropped. */
export interface AdmitResponse {
  encounterUuid: string;
  visitUuid: string;
  patientUuid: string;
}

export interface RawAdmitResponse {
  encounterUuid?: string | null;
  visitUuid?: string | null;
  patientUuid?: string | null;
}
