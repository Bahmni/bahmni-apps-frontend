export interface OrderAction {
  label: string;
  type: string;
  encounterType: string;
  requiredPrivilege?: string[];
  stoppedOrderReasonConceptSet?: string;
}

export interface CancellationDetails {
  readonly reason?: string;
  readonly note?: string;
  readonly cancelledBy?: string;
  readonly cancelledOn?: string;
}
