import type { ServiceRequest } from 'fhir/r4';
import type { CancellationDetails } from '../utils/models';

export enum LabInvestigationPriority {
  stat = 'Urgent',
  routine = 'Routine',
}

export interface Attachment {
  readonly url: string;
  readonly id: string;
  readonly contentType?: string;
}

export interface FormattedLabInvestigations {
  readonly id: string;
  readonly testName: string;
  readonly priority: LabInvestigationPriority;
  readonly orderedBy: string;
  readonly orderedDate: string; // ISO date string
  readonly formattedDate: string; // Formatted date for display
  readonly result?: string | LabTestResult[];
  readonly testType: string; // "Panel" or not
  readonly note?: string;
  readonly status: string; // FHIR ServiceRequest status, lower-cased (e.g. "active", "revoked")
  /** Why, when and by whom the order was cancelled, read from its cancellation record in the list. */
  readonly cancellationDetails?: CancellationDetails;
  readonly reportIds?: string[]; // Array of DiagnosticReport IDs if reports exist
  readonly attachments?: Attachment[]; // For panel test attachments
  readonly reportedBy?: string;
  readonly reportedDate?: string;
  readonly serviceRequest?: ServiceRequest;
}

export interface LabInvestigationsByDate {
  readonly date: string; // Formatted date string
  readonly rawDate: string; // Original ISO date string for sorting
  readonly tests: FormattedLabInvestigations[];
}

export interface LabTestResult {
  status: string;
  TestName: string;
  value: string;
  unit: string;
  referenceRange: string;
  reportedOn: string;
  actions: string;
  interpretation?: string;
  attachment?: Attachment; // For single test attachment
}
