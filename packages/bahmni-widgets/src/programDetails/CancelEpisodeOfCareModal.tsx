import { updateProgramState, useTranslation } from '@bahmni/services';
import React from 'react';

import { ActionModal } from '../actionModal';
import { CANCEL_EOC_MESSAGES } from './constants';
import { ProgramAction } from './model';
import { useEocActionModal } from './useEocActionModal';

interface CancelEpisodeOfCareModalProps {
  programUuid: string;
  stateUuid: string;
  action: ProgramAction;
  onClose: () => void;
  onSuccess: () => void;
}

const CancelEpisodeOfCareModal: React.FC<CancelEpisodeOfCareModalProps> = ({
  programUuid,
  stateUuid,
  action,
  onClose,
  onSuccess,
}) => {
  const { t } = useTranslation();

  const { reasons, isSubmitting, handleSubmit } = useEocActionModal({
    programUuid,
    reasonConceptSetUuid: action.metadata.reasonConceptSetUuid,
    reasonsQueryKey: 'eocCancelReasons',
    auditEvent: 'CANCEL_EOC',
    messages: CANCEL_EOC_MESSAGES,
    performAction: async (reason) => {
      await updateProgramState(programUuid, stateUuid, reason.uuid);
    },
    onSuccess,
  });

  return (
    <ActionModal
      idPrefix="cancel-eoc"
      heading={t('PROGRAM_CANCEL_EOC_MODAL_HEADING')}
      submitLabel={t('PROGRAM_CANCEL_EOC_SUBMIT')}
      danger
      warning={{
        title: t('PROGRAM_CANCEL_EOC_WARNING_TITLE'),
        message: t('PROGRAM_CANCEL_EOC_WARNING_MESSAGE'),
      }}
      reasons={reasons}
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
      onClose={onClose}
    />
  );
};

export default CancelEpisodeOfCareModal;
