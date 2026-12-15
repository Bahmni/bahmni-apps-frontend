import {
  MedicationFrequency as Frequency,
  type CDSCard,
} from '@bahmni/services';
import { Medication } from 'fhir/r4';
import { Concept } from './encounterConcepts';

export interface MedicationFilterResult {
  displayName: string;
  medication?: Medication;
  disabled: boolean;
}

export interface MedicationReason {
  uuid: string;
  display: string;
}

export interface MedicationInputEntry {
  id: string;
  medication: Medication;
  display: string;
  dosage: number;
  dosageUnit: Concept | null;
  frequency: Frequency | null;
  instruction: Concept | null;
  route: Concept | null;
  duration: number;
  durationUnit: DurationUnitOption | null;
  isSTAT: boolean;
  isPRN: boolean;
  startDate?: Date;
  dispenseQuantity: number;
  dispenseUnit: Concept | null;
  doseForm?: string;
  note?: string;
  medicationReason?: MedicationReason | null;
  actions: string[];

  // Edit support
  fhirResourceId?: string;
  isModified?: boolean;

  cdsCards?: CDSCard[];

  errors: {
    stat?: string;
    prn?: string;
    dosage?: string;
    dosageUnit?: string;
    frequency?: string;
    duration?: string;
    durationUnit?: string;
    instruction?: string;
    route?: string;
    startDate?: string;
    note?: string;
    reason?: string;
    dispenseQuantity?: string;
    dispenseUnit?: string;
  };
  hasBeenValidated: boolean;
}

export interface DurationUnitOption {
  code: 'a' | 's' | 'min' | 'd' | 'mo' | 'h' | 'wk' | undefined;
  display: string;
  daysMultiplier: number;
}
