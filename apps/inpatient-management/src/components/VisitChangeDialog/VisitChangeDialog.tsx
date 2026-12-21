import { Modal } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import {
  ADT_IDS,
  DIALOG_PORTAL_ID,
  DIALOG_PRIMARY_BUTTON_SELECTOR,
  adtTestId,
} from '../../constants/admit';
import { splitBoldSegments } from '../../domain/boldSegments';
import styles from './styles/VisitChangeDialog.module.scss';

interface VisitChangeDialogProps {
  open: boolean;
  visitType: string;
  defaultVisitType: string;
  onYes: () => void;
  onContinue: () => void;
  onClose: () => void;
}

/** "Current visit type is OPD, Do you want to close it and start a new IPD visit?" (FR-ADMIT-009, 010). */
export const VisitChangeDialog = ({
  open,
  visitType,
  defaultVisitType,
  onYes,
  onContinue,
  onClose,
}: VisitChangeDialogProps) => {
  const { t } = useTranslation();
  const message = t('VISIT_CHANGE_CONFIRMATION_DIALOG_MESSAGE_KEY', {
    visitType,
    defaultVisitType,
  });

  return (
    <Modal
      open={open}
      size="sm"
      id={ADT_IDS.visitChangeDialog}
      testId={adtTestId(ADT_IDS.visitChangeDialog)}
      portalId={DIALOG_PORTAL_ID}
      modalHeading={t('INPATIENT_ADMIT_VISIT_CHANGE_TITLE')}
      closeButtonLabel={t('INPATIENT_ADMIT_DIALOG_CLOSE')}
      primaryButtonText={t('VISIT_CHANGE_CONFIRMATION_OPTION_YES_KEY')}
      secondaryButtonText={t('VISIT_CHANGE_CONFIRMATION_OPTION_CONTINUE_KEY')}
      selectorPrimaryFocus={DIALOG_PRIMARY_BUTTON_SELECTOR}
      preventCloseOnClickOutside
      onRequestSubmit={onYes}
      onSecondarySubmit={onContinue}
      onRequestClose={onClose}
    >
      <p className={styles.message}>
        {splitBoldSegments(message).map(({ text, bold, offset }) =>
          bold ? <strong key={offset}>{text}</strong> : text,
        )}
      </p>
    </Modal>
  );
};
