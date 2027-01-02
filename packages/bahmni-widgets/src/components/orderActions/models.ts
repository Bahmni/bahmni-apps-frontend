export enum OrderActionType {
  CANCEL = 'cancel',
}

export interface OrderAction {
  label: string;
  type: string;
  encounterType: string;
  requiredPrivilege?: string[];
  stoppedOrderReasonConceptSet?: string;
}
