import { Column, Dropdown, Link, TextAreaWClose } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import React, { useState } from 'react';

import type { StopReason } from '../../../services/stopMedicationService';
import { useStopMedicationStore } from '../../../stores/stopMedicationsStore';
import styles from './styles/StopMedicationForm.module.scss';

const NOTE_MAX_LENGTH = 100;

interface StopReasonAndNoteProps {
  reasons: StopReason[];
}

/**
 * The reason dropdown and note shared by every stop / cancel form. It reads and
 * writes the store, so the form around it only decides which reasons to show.
 */
const StopReasonAndNote: React.FC<StopReasonAndNoteProps> = ({ reasons }) => {
  const { t } = useTranslation();
  const { stopReason, note, errors, fieldConfig, setStopReason, setNote } =
    useStopMedicationStore();

  const [hasNote, setHasNote] = useState(
    !!note || fieldConfig.note?.isMandatory === true,
  );

  const isStopReasonVisible = fieldConfig.stopReason?.isVisible !== false;
  const isNoteVisible = fieldConfig.note?.isVisible !== false;

  return (
    <>
      {isStopReasonVisible && (
        <Column sm={2} md={4} lg={8} className={styles.column}>
          <Dropdown
            id="stop-medication-reason"
            data-testid="stop-medication-reason-dropdown"
            titleText={t('CANCEL_ORDER_REASON_LABEL')}
            label={t('CANCEL_ORDER_REASON_LABEL')}
            items={reasons}
            itemToString={(item: StopReason) => (item ? item.display : '')}
            selectedItem={
              reasons.find((r) => r.uuid === stopReason?.uuid) ?? null
            }
            onChange={({
              selectedItem,
            }: {
              selectedItem: StopReason | null;
            }) => {
              // Allow deselection if same item clicked
              if (selectedItem?.uuid === stopReason?.uuid) {
                setStopReason(null);
              } else {
                setStopReason(selectedItem ?? null);
              }
            }}
            size="sm"
            invalid={!!errors.stopReason}
            invalidText={t(errors.stopReason ?? '')}
          />
        </Column>
      )}

      {isNoteVisible && (
        <Column sm={4} md={8} lg={16} className={styles.noteColumn}>
          {!hasNote && (
            <Link
              href="#"
              data-testid="stop-medication-add-note-link"
              onClick={(e: React.MouseEvent) => {
                e.preventDefault();
                setHasNote(true);
              }}
            >
              {t('CANCEL_ORDER_ADD_NOTE')}
            </Link>
          )}
          {hasNote && (
            <TextAreaWClose
              id="stop-medication-note"
              data-testid="stop-medication-note"
              labelText={t('CANCEL_ORDER_NOTE_LABEL')}
              placeholder={t('CANCEL_ORDER_NOTE_PLACEHOLDER')}
              value={note}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
                if (e.target.value.length <= NOTE_MAX_LENGTH) {
                  setNote(e.target.value);
                }
              }}
              onClose={() => {
                setHasNote(false);
                setNote('');
              }}
              enableCounter
              maxCount={NOTE_MAX_LENGTH}
            />
          )}
        </Column>
      )}
    </>
  );
};

export default StopReasonAndNote;
