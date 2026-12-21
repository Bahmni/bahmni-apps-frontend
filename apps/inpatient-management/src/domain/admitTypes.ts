import type { VisitSummary } from '../services/visit/models';
import type { AdmitBranch } from './admitBranch';
import type { BedSnapshot } from './admitFlow';
import type { AdmitConfigCode, NoteConcept } from './admitRequest';

export interface AdmitInput {
  patientUuid: string;
  /** The bed as it was when Admit was clicked, never the live selection (FR-ADMIT-038). */
  selectedBed: BedSnapshot;
  branch: AdmitBranch;
  visitSummary: VisitSummary | null;
  noteText: string;
  noteConcept: NoteConcept | null;
  infoToastAfterConvert: boolean;
}

/** An encounter that exists without its bed; held in memory for "Retry bed assignment" (UUIDs and a bed number only, R-21). */
export interface PendingAssignment {
  patientUuid: string;
  encounterUuid: string;
  bedId: number;
  bedNumber: string;
  wardUuid: string;
}

export type AdmitChainInput =
  | ({ mode: 'admit' } & AdmitInput)
  | { mode: 'retry'; pending: PendingAssignment };

export type AdmitOutcome =
  | { kind: 'success'; encounterUuid: string; bedConflict: boolean }
  | { kind: 'bed-taken'; occupantIdentifier: string | null }
  | { kind: 'partial'; pending: PendingAssignment }
  | { kind: 'config-error'; code: AdmitConfigCode };
