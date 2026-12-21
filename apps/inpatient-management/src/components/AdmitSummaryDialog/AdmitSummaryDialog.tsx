import { InlineNotification, Modal } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { adtTestId } from '@bahmni/widgets';
import {
  ADMIT_READMISSION_KEYS,
  ADT_IDS,
  DIALOG_PORTAL_ID,
  DIALOG_PRIMARY_BUTTON_SELECTOR,
} from '../../constants/admit';
import type { BedSnapshot } from '../../domain/admitFlow';
import type { NoteState } from '../../hooks/useAdmitFlow';
import { AdmitNotes } from './AdmitNotes';
import styles from './styles/AdmitSummaryDialog.module.scss';

interface AdmitSummaryDialogProps {
  open: boolean;
  bed: BedSnapshot;
  patientName: string;
  patientId: string;
  conceptName: string;
  noteState: NoteState;
  noteText: string;
  readmissionNote: 'discharged' | 'alreadyAdmitted' | null;
  isPending: boolean;
  onNoteChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

interface AdmitSummaryRowsProps {
  patientName: string;
  patientId: string;
  bed: BedSnapshot;
}

/** Patient name, patient id and the destination "ward, room, #bed" of the bed snapshot. */
const AdmitSummaryRows = ({
  patientName,
  patientId,
  bed,
}: AdmitSummaryRowsProps) => {
  const { t } = useTranslation();
  return (
    <dl className={styles.rows}>
      <div className={styles.row}>
        <dt className={styles.label}>{t('PATIENT_NAME_KEY')}</dt>
        <dd className={styles.value}>{patientName}</dd>
      </div>
      <div className={styles.row}>
        <dt className={styles.label}>{t('PATIENT_ID_KEY')}</dt>
        <dd className={styles.value}>{patientId}</dd>
      </div>
      <div className={styles.row}>
        <dt className={styles.destination}>{t('ADMIT_TO_KEY')}</dt>
        <dd className={styles.value}>
          {`${bed.wardName}, ${bed.roomName}, #${bed.bedNumber}`}
        </dd>
      </div>
    </dl>
  );
};

/**
 * "Admit Summary" (FR-ADMIT-011, 033): patient, destination from the bed snapshot, optional ADT notes. While the
 * chain runs, Cancel, X and Escape do nothing (FR-ADMIT-017).
 */
export const AdmitSummaryDialog = ({
  open,
  bed,
  patientName,
  patientId,
  conceptName,
  noteState,
  noteText,
  readmissionNote,
  isPending,
  onNoteChange,
  onSubmit,
  onCancel,
}: AdmitSummaryDialogProps) => {
  const { t } = useTranslation();
  const hasNotesControl = noteState === 'ready';

  return (
    <Modal
      open={open}
      size="sm"
      id={ADT_IDS.summaryDialog}
      testId={adtTestId(ADT_IDS.summaryDialog)}
      portalId={DIALOG_PORTAL_ID}
      modalHeading={t('ADMIT_SUMMARY_KEY')}
      closeButtonLabel={t('INPATIENT_ADMIT_DIALOG_CLOSE')}
      primaryButtonText={t('ADMIT_KEY')}
      secondaryButtonText={t('CANCEL_KEY')}
      loadingStatus={isPending ? 'active' : 'inactive'}
      loadingDescription={t('ADMIT_KEY')}
      selectorPrimaryFocus={
        hasNotesControl ? `#${ADT_IDS.notes}` : DIALOG_PRIMARY_BUTTON_SELECTOR
      }
      preventCloseOnClickOutside
      onRequestSubmit={onSubmit}
      onSecondarySubmit={onCancel}
      onRequestClose={isPending ? undefined : onCancel}
    >
      <AdmitSummaryRows
        patientName={patientName}
        patientId={patientId}
        bed={bed}
      />
      {readmissionNote && (
        <InlineNotification
          kind="info"
          lowContrast
          hideCloseButton
          subtitle={t(ADMIT_READMISSION_KEYS[readmissionNote])}
        />
      )}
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
