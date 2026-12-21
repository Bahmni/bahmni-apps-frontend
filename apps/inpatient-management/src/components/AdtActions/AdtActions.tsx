import { useReturnFocus } from '@bahmni/design-system';
import { hasPrivilege, useTranslation } from '@bahmni/services';
import {
  AdtActionButtons,
  PendingAssignmentBanner,
  useUserPrivilege,
} from '@bahmni/widgets';
import { useRef } from 'react';
import { ADT_ACTIONS_TEST_ID } from '../../constants/admit';
import { ASSIGN_BEDS_PRIVILEGE } from '../../constants/app';
import {
  SIBLING_REASON_KEYS,
  TRANSFER_DISCHARGE_IDS,
} from '../../constants/transferDischarge';
import { useAdmitFlow } from '../../hooks/useAdmitFlow';
import { useBedLayoutContext } from '../../hooks/useBedLayoutContext';
import { useTransferDischargeFlow } from '../../hooks/useTransferDischargeFlow';
import { DischargeDialog } from '../DischargeDialog';
import { TransferDialog } from '../TransferDialog';
import { AdmitDialogs } from './AdmitDialogs';
import styles from './styles/AdtActions.module.scss';

/** The ADT action row of the Bed Details panel (FR-ADMIT-002..004, FR-XFER-001, FR-DISCH-001): Admit with its dialogs, the pending-assignment banner, and Transfer/Discharge with their dialogs. */
const AdtActionsRow = ({ patientUuid }: { patientUuid: string }) => {
  const { t } = useTranslation();
  const admission = useAdmitFlow(patientUuid);
  const flow = useTransferDischargeFlow(patientUuid);
  const container = useRef<HTMLDivElement>(null);
  useReturnFocus(
    container,
    admission.state.step !== 'idle' ||
      flow.transferDialog.open ||
      flow.dischargeDialog.open,
  );
  const transferSlot = flow.transferSlot;
  const dischargeSlot = flow.dischargeSlot;
  const pendingAssignment = admission.pendingAssignment;

  return (
    <div
      ref={container}
      tabIndex={-1}
      className={styles.container}
      data-testid={ADT_ACTIONS_TEST_ID}
    >
      {pendingAssignment && (
        <PendingAssignmentBanner
          bedNumber={pendingAssignment.bedNumber}
          isPending={admission.isPending}
          onRetry={() => admission.onRetryAssignment(pendingAssignment)}
          onDismiss={admission.onDismissPending}
        />
      )}
      {flow.pendingMove && (
        <PendingAssignmentBanner
          id={TRANSFER_DISCHARGE_IDS.pendingMoveBanner}
          bedNumber={flow.pendingMove.toBedNumber}
          messageKey="INPATIENT_XFER_PARTIAL_FAILURE"
          messageValues={{
            bedNumber: flow.pendingMove.toBedNumber,
            currentBedNumber: flow.pendingMove.fromBedNumber,
          }}
          retryKey="INPATIENT_XFER_RETRY_ASSIGN"
          dismissKey="INPATIENT_XFER_DISMISS"
          isPending={
            admission.isPending || flow.transferSlot.isPending === true
          }
          onRetry={flow.onRetryMove}
          onDismiss={flow.onDismissMove}
        />
      )}
      <AdtActionButtons
        controls={admission.controls}
        isPending={admission.isPending}
        onAdmit={() => void admission.onAdmitClick()}
        onRetryVisitCheck={admission.retryVisitCheck}
        transfer={transferSlot}
        discharge={dischargeSlot}
      />
      {flow.transferReasonKey && (
        <p id={flow.transferReasonId} className={styles.reason}>
          {t(SIBLING_REASON_KEYS[flow.transferReasonKey])}
        </p>
      )}
      {flow.dischargeReasonKey && (
        <p id={flow.dischargeReasonId} className={styles.reason}>
          {t(SIBLING_REASON_KEYS[flow.dischargeReasonKey])}
        </p>
      )}
      {flow.isCheckingVisit && (
        <span role="status" className={styles.srOnly}>
          {t(flow.checkingVisitKey)}
        </span>
      )}
      <AdmitDialogs flow={admission} />
      <TransferDialog {...flow.transferDialog} />
      <DischargeDialog {...flow.dischargeDialog} />
    </div>
  );
};

/**
 * Renders the row only on the patient route for a user with `Assign Beds` (FR-ADMIT-002, 003); everywhere else it
 * does nothing, not even a request.
 */
export const AdtActions = () => {
  const { mode, patientUuid } = useBedLayoutContext();
  const { userPrivileges } = useUserPrivilege();
  if (
    mode !== 'patient' ||
    patientUuid === null ||
    !hasPrivilege(userPrivileges, ASSIGN_BEDS_PRIVILEGE)
  ) {
    return null;
  }
  return <AdtActionsRow patientUuid={patientUuid} />;
};
