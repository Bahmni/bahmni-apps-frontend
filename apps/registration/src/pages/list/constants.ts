import {
  SearchExtensionTabs,
  type SearchExtensionHandler,
} from '@bahmni/widgets';

export const EXTENSION_HANDLERS: Record<string, SearchExtensionHandler> = {
  'org.bahmni.registration.v2.search': SearchExtensionTabs,
};
