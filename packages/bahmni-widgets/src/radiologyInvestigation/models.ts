import type { ServiceRequest } from 'fhir/r4';
import type { OrderAction } from '../orderActions/models';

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
  readonly reportIds?: string[];
  readonly reportedBy?: string;
  readonly reportedDate?: string;
  readonly linkedOrders?: RadiologyInvestigationViewModel[];
  readonly serviceRequest?: ServiceRequest;
}

export type RadiologyOrderAction = OrderAction;
