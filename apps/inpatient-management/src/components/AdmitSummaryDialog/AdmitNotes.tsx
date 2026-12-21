import { SkeletonText, TextArea } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { adtTestId } from '@bahmni/widgets';
import { ADT_IDS } from '../../constants/admit';
import type { NoteState } from '../../hooks/useAdmitFlow';
import styles from './styles/AdmitSummaryDialog.module.scss';

interface AdmitNotesProps {
  noteState: NoteState;
  conceptName: string;
  noteText: string;
  disabled: boolean;
  onNoteChange: (value: string) => void;
}

/** The ADT notes control, labelled by the configured concept name; absent, loading, unavailable or ready (FR-ADMIT-011). */
export const AdmitNotes = ({
  noteState,
  conceptName,
  noteText,
  disabled,
  onNoteChange,
}: AdmitNotesProps) => {
  const { t } = useTranslation();

  if (noteState === 'absent') return null;
  if (noteState === 'loading') return <SkeletonText width="100%" />;
  if (noteState === 'unavailable') {
    return (
      <p role="status" className={styles.unavailable}>
        {t('INPATIENT_ADMIT_NOTES_UNAVAILABLE')}
      </p>
    );
  }
  return (
    <TextArea
      id={ADT_IDS.notes}
      testId={adtTestId(ADT_IDS.notes)}
      labelText={conceptName}
      rows={4}
      value={noteText}
      disabled={disabled}
      onChange={(event) => onNoteChange(event.target.value)}
    />
  );
};
