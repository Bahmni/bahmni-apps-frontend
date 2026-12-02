import {
  AUDIT_LOG_EVENT_DETAILS,
  AuditEventType,
  dispatchAuditEvent,
  dispatchEocUnlocked,
  updateProgramState,
  useTranslation,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';

import { ActionModal } from '../actionModal';
import { ActionValues } from '../actionModal/models';
import { usePatientUUID } from '../hooks/usePatientUUID';
import { useNotification } from '../notification';
import { fetchActionReasons } from './actionReasons';
import { ProgramAction } from './model';

interface ReopenEpisodeOfCareModalProps {
  programUuid: string;
  stateUuid: string;
  dateCompleted?: string | null;
  action: ProgramAction;
  onClose: () => void;
  onSuccess: () => void;
}

const reopenReasonsQueryKey = (reasonConceptSetUuid: string) =>
  ['eocReopenReasons', reasonConceptSetUuid] as const;

const ReopenEpisodeOfCareModal: React.FC<ReopenEpisodeOfCareModalProps> = ({
  programUuid,
  stateUuid,
  dateCompleted,
  action,
  onClose,
  onSuccess,
}) => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const patientUuid = usePatientUUID();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: reasons = [], isError: isReasonsError } = useQuery({
    queryKey: reopenReasonsQueryKey(action.metadata.reasonConceptSetUuid),
    queryFn: () => fetchActionReasons(action.metadata.reasonConceptSetUuid),
    staleTime: Infinity,
  });

  useEffect(() => {
    if (isReasonsError) {
      addNotification({
        type: 'error',
        title: t('PROGRAM_REOPEN_EOC_ERROR_TITLE'),
        message: t('PROGRAM_REOPEN_EOC_REASONS_LOAD_ERROR'),
        timeout: 5000,
      });
    }
  }, [isReasonsError, addNotification, t]);

  const handleSubmit = async ({ reason }: ActionValues) => {
    if (!reason) return;
    setIsSubmitting(true);
    try {
      await updateProgramState(
        programUuid,
        stateUuid,
        undefined,
        dateCompleted ?? undefined,
        reason.uuid,
      );
      dispatchEocUnlocked();
      if (patientUuid) {
        dispatchAuditEvent({
          eventType: AUDIT_LOG_EVENT_DETAILS.REOPEN_EOC
            .eventType as AuditEventType,
          patientUuid,
          messageParams: {
            programUuid,
            reason: reason.display,
          },
        });
      }
      addNotification({
        type: 'success',
        title: t('PROGRAM_REOPEN_EOC_SUCCESS_TITLE'),
        message: t('PROGRAM_REOPEN_EOC_SUCCESS_MESSAGE'),
        timeout: 5000,
      });
      onSuccess();
    } catch (error) {
      addNotification({
        type: 'error',
        title: t('PROGRAM_REOPEN_EOC_ERROR_TITLE'),
        message:
          error instanceof Error && error.message
            ? error.message
            : t('PROGRAM_REOPEN_EOC_ERROR_MESSAGE'),
        timeout: 7000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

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
