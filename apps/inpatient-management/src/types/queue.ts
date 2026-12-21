import type {
  AppExtensionEntryResponse,
  AppExtensionsResponse,
} from '@bahmni/services';
import type { QueueTabCount, QueueTileRow } from '@bahmni/widgets';

/** Shapes of the shared queue widgets (defined in `@bahmni/widgets`, aliased here for the app). */
export type { QueueTabCount, QueueTileRow };

/** The `ipd/extension.json` object map as the API answers it (validated by `validateQueueExtensions`). */
export type QueueExtensionMap = AppExtensionsResponse;
export type ExtensionEntry = AppExtensionEntryResponse;

/** One entry of `ipd/extension.json` (extension point `org.bahmni.patient.search`). */
export interface QueueDefinition {
  id: string;
  translationKey?: string;
  label?: string;
  order?: number;
  searchHandler?: string;
  forwardUrl?: string;
  requiredPrivilege?: string;
  additionalParams?: string;
  searchColumns?: string[];
}

export interface QueueRow {
  uuid: string;
  name: string;
  identifier: string;
  activeVisitUuid: string | null;
  hasBeenAdmitted: boolean;
  /** Remaining SQL columns are defined by the server. */
  [column: string]: unknown;
}

export interface QueueContext {
  loginLocationUuid: string;
  providerUuid?: string;
}
