import { Button, Tooltip, useReturnFocus } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { useRef, useState } from 'react';
import { BED_TAG_IDS, BED_TAG_TEST_IDS } from '../../constants/bedTags';
import {
  useEditBedTagsTarget,
  type EditBedTagsTarget,
} from '../../hooks/useEditBedTagsTarget';
import { BedTagsDialog } from '../BedTagsDialog';
import styles from './styles/EditBedTags.module.scss';

/** The Edit control of one bed and its dialog; focus returns to the control whenever the dialog closes (R-23). */
const EditBedTagsButton = ({
  bed,
  wardUuid,
  wardName,
  roomName,
  canUseEditor,
}: EditBedTagsTarget) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  useReturnFocus(wrapperRef, isOpen);

  // Without the server privileges the control stays visible and focusable (`aria-disabled`, never the native
  // `disabled`) so its reason can be read on hover and on keyboard focus (FR-TAG-021).
  const edit = (
    <Button
      kind="ghost"
      size="sm"
      className={
        canUseEditor
          ? styles.compact
          : `${styles.compact} ${styles.unavailable}`
      }
      id={BED_TAG_IDS.editButton}
      testId={BED_TAG_TEST_IDS.editButton}
      aria-label={t('INPATIENT_TAG_EDIT_ARIA_LABEL', {
        bedNumber: bed.bedNumber,
      })}
      aria-disabled={canUseEditor ? undefined : true}
      onClick={canUseEditor ? () => setIsOpen(true) : undefined}
    >
      {t('EDIT_KEY')}
    </Button>
  );

  return (
    <span ref={wrapperRef} className={styles.wrapper}>
      {canUseEditor ? (
        edit
      ) : (
        <Tooltip
          description={t('INPATIENT_TAG_MISSING_PRIVILEGES')}
          align="bottom"
        >
          {edit}
        </Tooltip>
      )}
      {isOpen && (
        <BedTagsDialog
          bed={bed}
          wardUuid={wardUuid}
          wardName={wardName}
          roomName={roomName}
          onClose={() => setIsOpen(false)}
        />
      )}
    </span>
  );
};

/**
 * The `editTagsAction` node of the Bed Details panel (spec 008): nothing unless the bed, the route and the privilege
 * allow editing (FR-TAG-001/002), otherwise the Edit control with its dialog.
 */
export const EditBedTags = () => {
  const target = useEditBedTagsTarget();
  return target === null ? null : <EditBedTagsButton {...target} />;
};
