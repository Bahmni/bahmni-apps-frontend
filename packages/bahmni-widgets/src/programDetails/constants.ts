export const KNOWN_FIELDS: string[] = [
  'programName',
  'startDate',
  'endDate',
  'outcome',
  'state',
  'careManager',
];

export const EPISODE_OF_CARE_FIELDS: string[] = ['careManager'];

export const EDIT_PATIENT_PROGRAMS_PRIVILEGE = 'Edit Patient Programs';

export const CANCEL_EOC_MESSAGES = {
  errorTitle: 'PROGRAM_CANCEL_EOC_ERROR_TITLE',
  errorMessage: 'PROGRAM_CANCEL_EOC_ERROR_MESSAGE',
  reasonsLoadError: 'PROGRAM_CANCEL_EOC_REASONS_LOAD_ERROR',
  successTitle: 'PROGRAM_CANCEL_EOC_SUCCESS_TITLE',
  successMessage: 'PROGRAM_CANCEL_EOC_SUCCESS_MESSAGE',
};

export const REOPEN_EOC_MESSAGES = {
  errorTitle: 'PROGRAM_REOPEN_EOC_ERROR_TITLE',
  errorMessage: 'PROGRAM_REOPEN_EOC_ERROR_MESSAGE',
  reasonsLoadError: 'PROGRAM_REOPEN_EOC_REASONS_LOAD_ERROR',
  successTitle: 'PROGRAM_REOPEN_EOC_SUCCESS_TITLE',
  successMessage: 'PROGRAM_REOPEN_EOC_SUCCESS_MESSAGE',
};
