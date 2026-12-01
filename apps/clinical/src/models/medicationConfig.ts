import { MedicationOrdersMetadataResponse } from '@bahmni/services';

export interface MedicationConfig
  extends MedicationOrdersMetadataResponse,
    MedicationJSONConfig {}

export interface DrugFormDefault {
  doseUnits?: string;
  route?: string;
}

export interface CancelOrderFieldConfig {
  isVisible?: boolean;
  isMandatory?: boolean;
}

export interface CancelOrderConfig {
  stopDate?: CancelOrderFieldConfig;
  stopReason?: CancelOrderFieldConfig;
  note?: CancelOrderFieldConfig;
}

export interface MedicationJSONConfig {
  drugFormDefaults?: Record<string, DrugFormDefault>;
  stopReasons?: string[];
  stopMedicationFields?: CancelOrderConfig;
}
