import type { QueueExtensionMap } from '../../types/queue';

const FORWARD_URL = '#/bedManagement/patient/{{patientUuid}}';

const shippedEntry = (
  key: string,
  order: number,
  translationKey: string,
  label: string,
  searchHandler?: string,
) => ({
  id: `bahmni.adt.patients.search.${key}`,
  extensionPointId: 'org.bahmni.patient.search',
  type: 'config',
  extensionParams: {
    ...(searchHandler && { searchHandler }),
    translationKey,
    forwardUrl: FORWARD_URL,
  },
  label,
  order,
  requiredPrivilege: 'app:adt',
});

// Shared by many test files: frozen, so a test that edits it throws instead of leaking into the next test (R-28).
const deepFreeze = <T extends object>(value: T): T => {
  Object.values(value).forEach((child) => {
    if (typeof child === 'object' && child !== null) deepFreeze(child);
  });
  return Object.freeze(value);
};

/** The five entries of the shipped `ipd/extension.json` (standard-config), keys and ids as deployed. */
export const SHIPPED_EXTENSION_MAP: QueueExtensionMap = deepFreeze({
  bahmniAdtPatientsSearchPatientsToAdmit: shippedEntry(
    'patientsToAdmit',
    1,
    'MODULE_LABEL_TO_ADMIT_KEY',
    'To Admit',
    'emrapi.sqlSearch.patientsToAdmit',
  ),
  bahmniAdtPatientsSearchPatientsAdmitted: shippedEntry(
    'patientsAdmitted',
    2,
    'MODULE_LABEL_ADMITTED_KEY',
    'Admitted',
    'emrapi.sqlSearch.admittedPatients',
  ),
  bahmniAdtPatientsSearchPatientsToTransfer: shippedEntry(
    'patientsToTransfer',
    3,
    'MODULE_LABEL_TO_TRANSFER_KEY',
    'To Transfer',
    'emrapi.sqlSearch.patientsToTransfer',
  ),
  bahmniAdtPatientsSearchPatientsToDischarge: shippedEntry(
    'patientsToDischarge',
    4,
    'MODULE_LABEL_TO_DISCHARGE_KEY',
    'To Discharge',
    'emrapi.sqlSearch.patientsToDischarge',
  ),
  bahmniAdtPatientsSearchAllPatients: shippedEntry(
    'allPatients',
    5,
    'MODULE_LABEL_ALL_KEY',
    'All',
  ),
});
