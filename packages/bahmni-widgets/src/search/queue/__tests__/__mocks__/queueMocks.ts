import type { Extension, SearchExtension } from '@bahmni/services';

export const mockExtensionWithRegisteredType: SearchExtension = {
  id: 'ext-1',
  extensionPointId: 'org.bahmni.example.v2.search',
  translationKey: 'ACTIVE_PATIENTS_SEARCH_LABEL',
  extensionParams: { searchHandler: 'testWidget' },
};

export const mockExtensionWithIcon: SearchExtension = {
  id: 'ext-2',
  extensionPointId: 'org.bahmni.example.v2.search',
  translationKey: 'ALL_PATIENTS_SEARCH_LABEL',
  icon: 'fa-user',
  extensionParams: { searchHandler: 'testWidget' },
};

export const mockExtensionWithUnregisteredType: SearchExtension = {
  id: 'ext-3',
  extensionPointId: 'org.bahmni.example.v2.search',
  translationKey: 'ACTIVE_PATIENTS_SEARCH_LABEL',
  extensionParams: { searchHandler: 'unregisteredWidget' },
};

export const mockExtensionWithNoSearchHandler: SearchExtension = {
  id: 'ext-4',
  extensionPointId: 'org.bahmni.example.v2.search',
  translationKey: 'ACTIVE_PATIENTS_SEARCH_LABEL',
};

export const mockSearchExtension: Extension = {
  id: 'ext-1',
  extensionPointId: 'org.bahmni.example.v2.search',
  translationKey: 'ACTIVE_PATIENTS_SEARCH_LABEL',
  extensionParams: { searchHandler: 'defaultSearch' },
};

export const mockPrivilegedSearchExtension: Extension = {
  ...mockSearchExtension,
  id: 'ext-2',
  requiredPrivileges: ['app:example'],
};

export const mockOrderedSearchExtensions: Extension[] = [
  { ...mockSearchExtension, id: 'ext-order-3', order: 3 },
  { ...mockSearchExtension, id: 'ext-no-order' },
  { ...mockSearchExtension, id: 'ext-order-1', order: 1 },
  { ...mockSearchExtension, id: 'ext-order-2', order: 2 },
];

export const mockOtherExtension: Extension = {
  id: 'ext-3',
  extensionPointId: 'org.bahmni.example.v2.other',
  translationKey: 'OTHER_LABEL',
};
