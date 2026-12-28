import { BAHMNI_APP_BASE_PATH } from '@bahmni/services';

export const BAHMNI_PATIENT_DOCUMENTS_NAMESPACE = 'document-upload';

export const BAHMNI_PATIENT_DOCUMENTS_QUEUE_PATH = `${BAHMNI_APP_BASE_PATH}/patient-documents/`;

export const PATIENT_DOCUMENTS_V2_CONFIG_BASE_URL =
  '/bahmni_config/openmrs/apps/documentUpload/v2';

export const DELETE_DOCUMENT_REFERENCE_PRIVILEGE = 'Delete DocumentReference';
