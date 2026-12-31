import { BAHMNI_APP_BASE_PATH } from '@bahmni/services';

export const REGISTRATION_NAMESPACE = 'registration';
export const BAHMNI_REGISTRATION_SEARCH = `${BAHMNI_APP_BASE_PATH}/registration/search`;
export const BAHMNI_REGISTRATION_PATIENT = `/${REGISTRATION_NAMESPACE}/patient`;
export const REGISTRATION_CONFIG_BASE_URL =
  '/bahmni_config/openmrs/apps/registration/v2';

export const getPatientUrl = (patientUuid: string): string =>
  `${BAHMNI_REGISTRATION_PATIENT}/${patientUuid}`;

export const getPatientUrlExternal = (patientUuid: string): string =>
  `${BAHMNI_APP_BASE_PATH}${BAHMNI_REGISTRATION_PATIENT}/${patientUuid}`;

export const DEFAULT_PHOTO_WIDTH_PX = 600;
export const DEFAULT_PHOTO_HEIGHT_PX = 600;
export const DEFAULT_PHOTO_MAX_FILE_SIZE_KB = 500;

export const DUPLICATE_PATIENTS_MESSAGE = 'DUPLICATE_PATIENTS';
export const CLOSE_MESSAGE = 'CLOSE';
export const READY_MESSAGE = 'READY';
export const PROCEED_MESSAGE = 'PROCEED';

// Carbon-owned class of the modal close button; shared so the coupling is visible
export const CARBON_MODAL_CLOSE_SELECTOR = '.cds--modal-close';
// Carbon-owned class of the tooltip wrapper around the modal close button
export const CARBON_TOOLTIP_SELECTOR = '.cds--tooltip';
export const RELOAD_MESSAGE = 'RELOAD';

export const BLOCKED_BY_DUPLICATES = 'blockedByDuplicates';
