import type { AdtNotesObservationRequest } from '@bahmni/services';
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

/** ADT notes observation (alias of the API request type; shared by specs 006 and 007). */
export type AdtNotesObservation = AdtNotesObservationRequest;
