import type { ActionConfig, ResultsTableConfig } from '../../models';

export const mockValidActions: ActionConfig[] = [
  {
    key: 'viewPatient',
    type: 'navigate',
    requiredPrivileges: ['View Patients'],
    navigationURL: '/patient/{name}',
  },
];

export const mockActionsWithDuplicateKeys: ActionConfig[] = [
  {
    key: 'viewPatient',
    type: 'navigate',
    navigationURL: '/patient/{name}',
  },
  {
    key: 'viewPatient',
    type: 'navigate',
    navigationURL: '/patient/{id}',
  },
];

export const mockContextWithValidActions: ResultsTableConfig = {
  pageSize: 10,
  batchSize: 50,
  resultFields: [
    {
      translationKey: 'PATIENT_NAME',
      expression: 'name',
      action: 'viewPatient',
    },
  ],
  actions: mockValidActions,
};

export const mockContextWithUnknownActionKey: ResultsTableConfig = {
  ...mockContextWithValidActions,
  resultFields: [
    {
      translationKey: 'PATIENT_NAME',
      expression: 'name',
      action: 'unknownAction',
    },
  ],
};

export const mockContextWithMissingActionsArray: ResultsTableConfig = {
  ...mockContextWithValidActions,
  actions: undefined,
};
