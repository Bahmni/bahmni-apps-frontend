import type { BedDetails } from '../types/bed';
import type { NoteConcept } from './admitRequest';

/** The patient's current bed, mapped from 002's `BedDetails` (`null` ward/room names become ''). */
export interface CurrentBed {
  bedId: number;
  bedNumber: string;
  wardUuid: string | null;
  wardName: string;
  roomName: string;
}

/** The target bed as it was when Transfer was clicked (spec 004's `SelectedTargetBed` subset). */
export interface MoveTarget {
  bedId: number;
  bedNumber: string;
  wardUuid: string;
  wardName: string;
  roomName: string;
}

/** An encounter that exists without its bed move; held in memory for "Retry bed move" (UUIDs and bed numbers only, R-21). */
export interface PendingMove {
  patientUuid: string;
  encounterUuid: string;
  toBedId: number;
  toBedNumber: string;
  toWardUuid: string;
  fromBedId: number;
  fromBedNumber: string;
  fromWardUuid: string | null;
}

export interface TransferInput {
  mode: 'transfer';
  patientUuid: string;
  from: CurrentBed;
  to: MoveTarget;
  noteText: string;
  noteConcept: NoteConcept | null;
}

export type TransferMutationInput =
  | TransferInput
  | { mode: 'retry'; pending: PendingMove };

export type TransferOutcome =
  | { kind: 'success'; encounterUuid: string; bedConflict: boolean }
  | { kind: 'no-active-visit' }
  | { kind: 'visit-check-failed' }
  | { kind: 'bed-taken'; occupantIdentifier: string | null }
  | { kind: 'partial'; pending: PendingMove; serverMessage?: string }
  | {
      kind: 'config-error';
      code: 'ENCOUNTER_TYPE_MISSING' | 'VISIT_TYPE_UNKNOWN';
    };

export interface DischargeInput {
  patientUuid: string;
  bed: CurrentBed;
  noteText: string;
  noteConcept: NoteConcept | null;
}

export type DischargeOutcome =
  | {
      kind: 'success';
      encounterUuid: string;
      visitUuid: string;
      bedNumber: string;
    }
  | { kind: 'already-released' }
  | { kind: 'config-error'; code: 'ENCOUNTER_TYPE_MISSING' };

/** What the click-time fresh visit lookup found (the patient uuid is bound by the caller). */
export type VisitCheck =
  | { ok: true; visitUuid: string; visitTypeName: string | null }
  | { ok: false; kind: 'no-active-visit' };

/** Maps the patient-bed view model to the CURRENT bed of the dialogs and the invalidation set. */
export const toCurrentBed = (bed: BedDetails): CurrentBed => ({
  bedId: bed.bedId,
  bedNumber: bed.bedNumber ?? '',
  wardUuid: bed.wardUuid,
  wardName: bed.wardName ?? '',
  roomName: bed.roomName ?? '',
});
