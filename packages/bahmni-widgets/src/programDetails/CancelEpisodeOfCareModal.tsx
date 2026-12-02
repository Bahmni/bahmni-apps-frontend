import {
  AUDIT_LOG_EVENT_DETAILS,
  AuditEventType,
  dispatchAuditEvent,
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

interface CancelEpisodeOfCareModalProps {
  programUuid: string;
  stateUuid: string;
  action: ProgramAction;
  onClose: () => void;
  onSuccess: () => void;
}

const cancelReasonsQueryKey = (reasonConceptSetUuid: string) =>
  ['eocCancelReasons', reasonConceptSetUuid] as const;

const CancelEpisodeOfCareModal: React.FC<CancelEpisodeOfCareModalProps> = ({
  programUuid,
  stateUuid,
  action,
  onClose,
  onSuccess,
}) => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const patientUuid = usePatientUUID();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: reasons = [], isError: isReasonsError } = useQuery({
    queryKey: cancelReasonsQueryKey(action.metadata.reasonConceptSetUuid),
    queryFn: () => fetchActionReasons(action.metadata.reasonConceptSetUuid),
    staleTime: Infinity,
  });

  useEffect(() => {
    if (isReasonsError) {
      addNotification({
        type: 'error',
        title: t('PROGRAM_CANCEL_EOC_ERROR_TITLE'),
        message: t('PROGRAM_CANCEL_EOC_REASONS_LOAD_ERROR'),
        timeout: 5000,
      });
    }
  }, [isReasonsError, addNotification, t]);

  const handleSubmit = async ({ reason }: ActionValues) => {
    if (!reason) return;
    setIsSubmitting(true);
    try {
      await updateProgramState(programUuid, stateUuid, reason.uuid);
      if (patientUuid) {
        dispatchAuditEvent({
          eventType: AUDIT_LOG_EVENT_DETAILS.CANCEL_EOC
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
        title: t('PROGRAM_CANCEL_EOC_SUCCESS_TITLE'),
        message: t('PROGRAM_CANCEL_EOC_SUCCESS_MESSAGE'),
        timeout: 5000,
      });
      onSuccess();
    } catch (error) {
      addNotification({
        type: 'error',
        title: t('PROGRAM_CANCEL_EOC_ERROR_TITLE'),
        message:
          error instanceof Error && error.message
            ? error.message
            : t('PROGRAM_CANCEL_EOC_ERROR_MESSAGE'),
        timeout: 7000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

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
