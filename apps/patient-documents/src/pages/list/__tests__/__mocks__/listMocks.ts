import type { Extension } from '@bahmni/services';

export const mockSearchExtension: Extension = {
  id: 'ext-1',
  extensionPointId: 'org.bahmni.documentUpload.v2.search',
  translationKey: 'ACTIVE_PATIENTS_SEARCH_LABEL',
  extensionParams: { searchHandler: 'defaultSearch' },
};

export const mockPrivilegedSearchExtension: Extension = {
  id: 'ext-2',
  extensionPointId: 'org.bahmni.documentUpload.v2.search',
  translationKey: 'ACTIVE_PATIENTS_SEARCH_LABEL',
  requiredPrivileges: ['app:patient-documents'],
  extensionParams: { searchHandler: 'defaultSearch' },
};

export const mockOrderedSearchExtensions: Extension[] = [
  { ...mockSearchExtension, id: 'ext-order-3', order: 3 },
  { ...mockSearchExtension, id: 'ext-no-order' },
  { ...mockSearchExtension, id: 'ext-order-1', order: 1 },
  { ...mockSearchExtension, id: 'ext-order-2', order: 2 },
];

export const mockOtherExtension: Extension = {
  id: 'ext-3',
  extensionPointId: 'org.bahmni.documentUpload.v2.other',
  translationKey: 'OTHER_LABEL',
};
