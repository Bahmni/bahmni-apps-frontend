import type { ServiceRequest } from 'fhir/r4';
import type { CancellationDetails } from '../utils/Investigations';

export interface ImagingStudy {
  id: string;
  StudyInstanceUIDs: string;
  status: string;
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
  readonly reportIds?: string[];
  readonly reportedBy?: string;
  readonly reportedDate?: string;
  readonly linkedOrders?: RadiologyInvestigationViewModel[];
  readonly cancellationDetails?: CancellationDetails;
  readonly serviceRequest?: ServiceRequest;
}

export interface RadiologyOrderAction {
  label: string;
  type: string;
  encounterType: string;
  requiredPrivilege?: string[];
}
