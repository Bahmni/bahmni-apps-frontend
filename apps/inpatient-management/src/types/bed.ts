import type { BedLayoutPatient } from '@bahmni/widgets';

export type { AssignBedRequest } from '@bahmni/services';

/** The patient on a bed (alias of the shared bed layout widget type). */
export type PatientRef = BedLayoutPatient;

export interface BedDetails {
  bedId: number;
  bedNumber: string;
  bedTypeName: string | null;
  roomName: string | null;
  wardUuid: string | null;
  wardName: string | null;
  physicalLocationUuid: string | null;
  patients: PatientRef[];
}

/** ADT notes observation; defined once and imported by specs 006 and 007. */
export interface AdtNotesObservation {
  concept: { uuid: string; name: string; dataType: string };
  value: string;
  groupMembers: [];
}
