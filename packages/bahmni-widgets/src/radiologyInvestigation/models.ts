import type { ServiceRequest } from 'fhir/r4';

export interface ImagingStudy {
  id: string;
  StudyInstanceUIDs: string;
  status: string;
}

export interface CancellationDetails {
  readonly reason?: string;
  readonly note?: string;
  readonly cancelledBy?: string;
  readonly cancelledOn?: string;
}

export interface RadiologyInvestigationViewModel {
  readonly id: string;
  readonly testName: string;
  readonly priority: string;
  readonly orderedBy: string;
  readonly orderedDate: string;
  readonly status: string;
  readonly replaces?: string[];
  readonly basedOn?: string[];
  readonly imagingStudies?: ImagingStudy[];
  readonly note?: string;
  /** True for orders billed as part of a care service package (CSP). */
  readonly billingExempt?: boolean;
  readonly reportIds?: string[];
  readonly reportedBy?: string;
  readonly reportedDate?: string;
  readonly linkedOrders?: RadiologyInvestigationViewModel[];
  readonly serviceRequest?: ServiceRequest;
}

export interface RadiologyOrderAction {
  label: string;
  type: string;
  encounterType: string;
  requiredPrivilege?: string[];
}
