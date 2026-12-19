import { useTranslation } from '@bahmni/services';
import { useNotification } from '@bahmni/widgets';
import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import type { QueueRowView } from '../domain/mapQueueRow';
import { toAppPath } from '../domain/navigation';
import {
  resolveForwardUrl,
  type QueueNavigationTarget,
} from '../domain/resolveForwardUrl';

type RefusedReason = Extract<
  QueueNavigationTarget,
  { kind: 'refused' }
>['reason'];

/**
 * Opening a queue row (FR-QUEUE-026): `resolve` decides the target (pure); `open` navigates in the router, loads a
 * configured URL in the same tab, or raises the localized error of a refusal (none for a row without a uuid).
 */
export const useQueueNavigation = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { addNotification } = useNotification();

  const resolve = useCallback(
    (forwardUrl: string | undefined, row: QueueRowView) =>
      resolveForwardUrl(forwardUrl, row, globalThis.location.origin),
    [],
  );

  const notifyRefusal = useCallback(
    (reason: RefusedReason) => {
      if (reason === 'missing-uuid') return;
      addNotification({
        type: 'error',
        title: t('INPATIENT_QUEUE_LINK_ERROR_TITLE'),
        message: t(
          reason === 'no-active-visit'
            ? 'INPATIENT_LINK_NO_ACTIVE_VISIT'
            : 'INPATIENT_QUEUE_LINK_INVALID',
        ),
      });
    },
    [addNotification, t],
  );

  const open = useCallback(
    (forwardUrl: string | undefined, row: QueueRowView) => {
      const target = resolve(forwardUrl, row);
      if (target.kind === 'internal') {
        navigate(toAppPath(target.path));
      } else if (target.kind === 'url') {
        globalThis.location.assign(target.href);
      } else {
        notifyRefusal(target.reason);
      }
    },
    [navigate, notifyRefusal, resolve],
  );

  return { resolve, open };
};
