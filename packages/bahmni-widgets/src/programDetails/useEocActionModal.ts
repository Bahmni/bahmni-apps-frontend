import {
  AUDIT_LOG_EVENT_DETAILS,
  AuditEventType,
  dispatchAuditEvent,
  useTranslation,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { ActionReason, ActionValues } from '../actionModal/models';
import { usePatientUUID } from '../hooks/usePatientUUID';
import { useNotification } from '../notification';
import { fetchActionReasons } from '../utils/actionReasons';

interface EocActionMessages {
  errorTitle: string;
  errorMessage: string;
  reasonsLoadError: string;
  successTitle: string;
  successMessage: string;
}

interface UseEocActionModalOptions {
  programUuid: string;
  reasonConceptSetUuid: string;
  reasonsQueryKey: string;
  auditEvent: keyof typeof AUDIT_LOG_EVENT_DETAILS;
  messages: EocActionMessages;
  performAction: (reason: ActionReason) => Promise<void>;
  onSuccess: () => void;
}

export const useEocActionModal = ({
  programUuid,
  reasonConceptSetUuid,
  reasonsQueryKey,
  auditEvent,
  messages,
  performAction,
  onSuccess,
}: UseEocActionModalOptions) => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const patientUuid = usePatientUUID();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: reasons = [], isError: isReasonsError } = useQuery({
    queryKey: [reasonsQueryKey, reasonConceptSetUuid],
    queryFn: () => fetchActionReasons(reasonConceptSetUuid),
    staleTime: Infinity,
  });

  useEffect(() => {
    if (isReasonsError) {
      addNotification({
        type: 'error',
        title: t(messages.errorTitle),
        message: t(messages.reasonsLoadError),
        timeout: 5000,
      });
    }
  }, [isReasonsError, addNotification, t, messages]);

  const handleSubmit = async ({ reason }: ActionValues) => {
    if (!reason) return;
    setIsSubmitting(true);
    try {
      await performAction(reason);
      if (patientUuid) {
        dispatchAuditEvent({
          eventType: AUDIT_LOG_EVENT_DETAILS[auditEvent]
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
        title: t(messages.successTitle),
        message: t(messages.successMessage),
        timeout: 5000,
      });
      onSuccess();
    } catch (error) {
      addNotification({
        type: 'error',
        title: t(messages.errorTitle),
        message:
          error instanceof Error && error.message
            ? error.message
            : t(messages.errorMessage),
        timeout: 7000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return { reasons, isSubmitting, handleSubmit };
};
