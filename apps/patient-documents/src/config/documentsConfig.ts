import { getConfig } from '@bahmni/services';
import { PATIENT_DOCUMENTS_V2_CONFIG_BASE_URL } from '../constants/app';
import type { PatientDocumentsConfig } from '../providers/patientDocumentsConfig/models';
import schema from '../providers/patientDocumentsConfig/schema.json';

export const PATIENT_DOCUMENTS_CONFIG_URL =
  PATIENT_DOCUMENTS_V2_CONFIG_BASE_URL + '/app.json';

export const getPatientDocumentsConfig = () =>
  getConfig<PatientDocumentsConfig>(PATIENT_DOCUMENTS_CONFIG_URL, schema);
