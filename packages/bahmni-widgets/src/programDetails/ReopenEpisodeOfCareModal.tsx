import {
  dispatchEocUnlocked,
  updateProgramState,
  useTranslation,
} from '@bahmni/services';
import React from 'react';

import { ActionModal } from '../actionModal';
import { REOPEN_EOC_MESSAGES } from './constants';
import { ProgramAction } from './model';
import { useEocActionModal } from './useEocActionModal';

interface ReopenEpisodeOfCareModalProps {
  programUuid: string;
  stateUuid: string;
  dateCompleted?: string | null;
  action: ProgramAction;
  onClose: () => void;
  onSuccess: () => void;
}

const ReopenEpisodeOfCareModal: React.FC<ReopenEpisodeOfCareModalProps> = ({
  programUuid,
  stateUuid,
  dateCompleted,
  action,
  onClose,
  onSuccess,
}) => {
  const { t } = useTranslation();

  const { reasons, isSubmitting, handleSubmit } = useEocActionModal({
    programUuid,
    reasonConceptSetUuid: action.metadata.reasonConceptSetUuid,
    reasonsQueryKey: 'eocReopenReasons',
    auditEvent: 'REOPEN_EOC',
    messages: REOPEN_EOC_MESSAGES,
    performAction: async (reason) => {
      await updateProgramState(
        programUuid,
        stateUuid,
        undefined,
        dateCompleted ?? undefined,
        reason.uuid,
      );
      dispatchEocUnlocked();
    },
    onSuccess,
  });

  return (
    <ActionModal
      idPrefix="reopen-eoc"
      heading={t('PROGRAM_REOPEN_EOC_MODAL_HEADING')}
      submitLabel={t('PROGRAM_REOPEN_EOC_SUBMIT')}
      reasons={reasons}
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
      onClose={onClose}
    />
  );
};

export default ReopenEpisodeOfCareModal;
