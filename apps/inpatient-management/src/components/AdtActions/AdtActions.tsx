import { hasPrivilege } from '@bahmni/services';
import { useUserPrivilege } from '@bahmni/widgets';
import { useRef } from 'react';
import { ADT_ACTIONS_TEST_ID } from '../../constants/admit';
import { ASSIGN_BEDS_PRIVILEGE } from '../../constants/app';
import { useAdmitFlow } from '../../hooks/useAdmitFlow';
import { useBedLayoutContext } from '../../hooks/useBedLayoutContext';
import { useReturnFocus } from '../../hooks/useReturnFocus';
import { PendingAssignmentBanner } from '../PendingAssignmentBanner';
import { AdmitDialogs } from './AdmitDialogs';
import { AdtActionButtons, type AdtActionSlot } from './AdtActionButtons';
import styles from './styles/AdtActions.module.scss';

export type { AdtActionSlot } from './AdtActionButtons';

interface AdtActionsProps {
  transfer?: AdtActionSlot;
  discharge?: AdtActionSlot;
}

/** The ADT action row of the Bed Details panel (FR-ADMIT-002..004): Admit with its dialogs and the pending-assignment banner; Transfer and Discharge belong to spec 007. */
const AdtActionsRow = ({
  patientUuid,
  ...slots
}: AdtActionsProps & { patientUuid: string }) => {
  const flow = useAdmitFlow(patientUuid);
  const { controls, pendingAssignment } = flow;
  const container = useRef<HTMLDivElement>(null);
  useReturnFocus(container, flow.state.step !== 'idle');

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
          isPending={flow.isPending}
          onRetry={() => flow.onRetryAssignment(pendingAssignment)}
          onDismiss={flow.onDismissPending}
        />
      )}
      <AdtActionButtons
        controls={controls}
        isPending={flow.isPending}
        onAdmit={() => void flow.onAdmitClick()}
        onRetryVisitCheck={flow.retryVisitCheck}
        {...slots}
      />
      <AdmitDialogs flow={flow} />
    </div>
  );
};

/**
 * Renders the row only on the patient route for a user with `Assign Beds` (FR-ADMIT-002, 003); everywhere else it does
 * nothing, not even a request.
 */
export const AdtActions = (props: AdtActionsProps) => {
  const { mode, patientUuid } = useBedLayoutContext();
  const { userPrivileges } = useUserPrivilege();
  if (
    mode !== 'patient' ||
    patientUuid === null ||
    !hasPrivilege(userPrivileges, ASSIGN_BEDS_PRIVILEGE)
  ) {
    return null;
  }
  return <AdtActionsRow {...props} patientUuid={patientUuid} />;
};
