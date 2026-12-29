import i18n from 'i18next';

/** The English texts the host app ships for the ADT action widgets (the widgets only look the keys up). */
export const ADT_TEXTS: Record<string, string> = {
  ADMIT_KEY: 'Admit',
  MOVEMENT_KEY: 'Transfer',
  DISCHARGE_KEY: 'Discharge',
  INPATIENT_ADMIT_MISSING_PRIVILEGES:
    'You do not have all the privileges required to assign beds.',
  INPATIENT_ADMIT_PENDING_ASSIGNMENT:
    'Finish or dismiss the pending bed assignment before admitting again.',
  SELECT_BED_TO_ADMIT_PATIENT_DEFAULT_MESSAGE:
    'Please select a bed to admit patient',
  INPATIENT_ADMIT_VISIT_CHECK_FAILED:
    "Could not check the patient's current visit.",
  INPATIENT_DATA_RETRY: 'Retry',
  INPATIENT_ADMIT_PARTIAL_FAILURE:
    'The admission was recorded, but bed {{bedNumber}} could not be assigned.',
  INPATIENT_ADMIT_RETRY_ASSIGN: 'Retry bed assignment',
  INPATIENT_ADMIT_DISMISS: 'Dismiss',
  INPATIENT_XFER_PARTIAL_FAILURE:
    'The transfer was recorded, but bed {{bedNumber}} could not be assigned. The patient is still in bed {{currentBedNumber}}.',
  INPATIENT_XFER_RETRY_ASSIGN: 'Retry bed move',
  INPATIENT_XFER_DISMISS: 'Dismiss',
};

export const addAdtTexts = (): void => {
  i18n.addResourceBundle('en', 'translation', ADT_TEXTS, true, true);
};
