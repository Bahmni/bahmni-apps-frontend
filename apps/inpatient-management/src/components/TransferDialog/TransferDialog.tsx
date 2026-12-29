import { ArrowRight, Modal } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { adtTestId } from '@bahmni/widgets';
import {
  ADT_IDS,
  DIALOG_PORTAL_ID,
  DIALOG_PRIMARY_BUTTON_SELECTOR,
} from '../../constants/admit';
import { TRANSFER_DISCHARGE_IDS } from '../../constants/transferDischarge';
import type { CurrentBed, MoveTarget } from '../../domain/transferTypes';
import type { NoteState } from '../../hooks/useAdmitNotes';
import { AdmitNotes } from '../AdmitSummaryDialog/AdmitNotes';
import styles from './styles/TransferDialog.module.scss';

export interface TransferDialogProps {
  open: boolean;
  from: CurrentBed | null;
  to: MoveTarget | null;
  patientName: string;
  conceptName: string;
  noteState: NoteState;
  noteText: string;
  isPending: boolean;
  onNoteChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

const BedLines = ({
  wardName,
  roomName,
  bedNumber,
}: {
  wardName: string;
  roomName: string;
  bedNumber: string;
}) => (
  <div className={styles.lines}>
    <div>{wardName}</div>
    <div>{roomName}</div>
    <div>{bedNumber}</div>
  </div>
);

/**
 * "Patient Movement" (FR-XFER-003/004): the patient, the current bed and the target bed from the click-time snapshot,
 * the optional ADT notes. While the chain runs, Cancel, X and Escape do nothing (FR-XFER-016).
 */
export const TransferDialog = ({
  open,
  from,
  to,
  patientName,
  conceptName,
  noteState,
  noteText,
  isPending,
  onNoteChange,
  onSubmit,
  onCancel,
}: TransferDialogProps) => {
  const { t } = useTranslation();
  if (!from || !to) return null;
  const hasNotesControl = noteState === 'ready';

  return (
    <Modal
      open={open}
      size="sm"
      id={TRANSFER_DISCHARGE_IDS.transferDialog}
      testId={adtTestId(TRANSFER_DISCHARGE_IDS.transferDialog)}
      portalId={DIALOG_PORTAL_ID}
      modalHeading={t('PATIENT_MOVEMENT_KEY')}
      closeButtonLabel={t('INPATIENT_ADMIT_DIALOG_CLOSE')}
      primaryButtonText={t('MOVE_KEY')}
      secondaryButtonText={t('CANCEL_KEY')}
      loadingStatus={isPending ? 'active' : 'inactive'}
      loadingDescription={t('MOVE_KEY')}
      selectorPrimaryFocus={
        hasNotesControl ? `#${ADT_IDS.notes}` : DIALOG_PRIMARY_BUTTON_SELECTOR
      }
      preventCloseOnClickOutside
      onRequestSubmit={onSubmit}
      onSecondarySubmit={onCancel}
      onRequestClose={isPending ? undefined : onCancel}
    >
      <dl className={styles.rows}>
        <div className={styles.row}>
          <dt className={styles.label}>{t('PATIENT_NAME_KEY')}</dt>
          <dd className={styles.value}>{patientName}</dd>
        </div>
      </dl>
      <div className={styles.movement}>
        <section className={styles.column}>
          <h3 className={styles.columnLabel}>{t('MOVEMENT_FROM_KEY')}</h3>
          <BedLines
            wardName={from.wardName}
            roomName={from.roomName}
            bedNumber={from.bedNumber}
          />
        </section>
        <ArrowRight className={styles.arrow} aria-hidden />
        <section className={styles.column}>
          <h3 className={styles.columnLabel}>{t('MOVEMENT_TO_KEY')}</h3>
          <BedLines
            wardName={to.wardName}
            roomName={to.roomName}
            bedNumber={to.bedNumber}
          />
        </section>
      </div>
      <AdmitNotes
        noteState={noteState}
        conceptName={conceptName}
        noteText={noteText}
        disabled={isPending}
        onNoteChange={onNoteChange}
      />
    </Modal>
  );
};
