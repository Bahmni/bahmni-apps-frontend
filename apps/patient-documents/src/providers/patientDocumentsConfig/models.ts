import type { Extension } from '@bahmni/services';

export interface PatientDocumentsConfig {
  extensions?: Extension[];
}

export interface PatientDocumentsConfigContextType {
  patientDocumentsConfig: PatientDocumentsConfig | null | undefined;
  isLoading: boolean;
  error: Error | null;
}
