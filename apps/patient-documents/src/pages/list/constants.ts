import {
  SearchExtensionTabs,
  type SearchExtensionHandler,
} from '@bahmni/widgets';

export const EXTENSION_HANDLERS: Record<string, SearchExtensionHandler> = {
  'org.bahmni.documentUpload.v2.search': SearchExtensionTabs,
};
