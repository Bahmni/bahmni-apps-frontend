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
