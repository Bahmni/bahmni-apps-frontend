import { Modal } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { adtTestId } from '@bahmni/widgets';
import {
  ADT_IDS,
  DIALOG_PORTAL_ID,
  DIALOG_PRIMARY_BUTTON_SELECTOR,
} from '../../constants/admit';
import { TRANSFER_DISCHARGE_IDS } from '../../constants/transferDischarge';
import type { CurrentBed } from '../../domain/transferTypes';
import type { NoteState } from '../../hooks/useAdmitNotes';
import { AdmitNotes } from '../AdmitSummaryDialog/AdmitNotes';
import styles from './styles/DischargeDialog.module.scss';

export interface DischargeDialogProps {
  open: boolean;
  bed: CurrentBed | null;
  patientName: string;
  conceptName: string;
  noteState: NoteState;
  noteText: string;
  isPending: boolean;
  onNoteChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

/**
 * "Discharge Summary" (FR-DISCH-004/005/015): the patient and the current bed as "ward, room, #bed", the optional ADT
 * notes. While the chain runs, Cancel, X and Escape do nothing; the overlay never closes the dialog.
 */
export const DischargeDialog = ({
  open,
  bed,
  patientName,
  conceptName,
  noteState,
  noteText,
  isPending,
  onNoteChange,
  onSubmit,
  onCancel,
}: DischargeDialogProps) => {
  const { t } = useTranslation();
  if (!bed) return null;
  const hasNotesControl = noteState === 'ready';

  return (
    <Modal
      open={open}
      size="sm"
      id={TRANSFER_DISCHARGE_IDS.dischargeDialog}
      testId={adtTestId(TRANSFER_DISCHARGE_IDS.dischargeDialog)}
      portalId={DIALOG_PORTAL_ID}
      modalHeading={t('DISCHARGE_SUMMARY_KEY')}
      closeButtonLabel={t('INPATIENT_ADMIT_DIALOG_CLOSE')}
      primaryButtonText={t('DISCHARGE_KEY')}
      secondaryButtonText={t('CANCEL_KEY')}
      loadingStatus={isPending ? 'active' : 'inactive'}
      loadingDescription={t('DISCHARGE_KEY')}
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
        <div className={styles.row}>
          <dt className={styles.sourceLabel}>{t('DISCHARGE_FROM_KEY')}</dt>
          <dd className={styles.value}>
            {`${bed.wardName}, ${bed.roomName}, #${bed.bedNumber}`}
          </dd>
        </div>
      </dl>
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
