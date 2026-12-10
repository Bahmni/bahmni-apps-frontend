import { PatientSearchField } from '@bahmni/services';

export interface SearchPatientConfig {
  patientDetailUrl?: string;
  searchFields?: PatientSearchField[];
}
