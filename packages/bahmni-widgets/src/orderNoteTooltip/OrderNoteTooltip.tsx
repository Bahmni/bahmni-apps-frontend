import { TooltipIcon } from '@bahmni/design-system';
import { formatDateTime, useTranslation } from '@bahmni/services';
import React from 'react';
import type { CancellationDetails } from '../orderActions';
import styles from './styles/OrderNoteTooltip.module.scss';

interface OrderNoteTooltipProps {
  orderId: string;
  status: string;
  note?: string;
  cancellation?: CancellationDetails;
}

const OrderNoteTooltip: React.FC<OrderNoteTooltipProps> = ({
  orderId,
  status,
  note,
  cancellation,
}) => {
  const { t } = useTranslation();

  const cancellationTooltip = () => {
    if (status !== 'revoked' || !cancellation) return null;

    const cancelledOn =
      cancellation.cancelledOn &&
      formatDateTime(cancellation.cancelledOn, t).formattedResult;
    const cancelledOnBy = [
      cancelledOn,
      cancellation.cancelledBy &&
        `${t('ORDER_CANCELLED_BY')} ${cancellation.cancelledBy}`,
    ]
      .filter(Boolean)
      .join(' ');

    const orderNote = note !== cancellation.note ? note : undefined;
    const reasonAndNote = [cancellation.reason, cancellation.note].filter(
      Boolean,
    );
    if (reasonAndNote.length === 0 && !cancelledOnBy) return null;

    return (
      <TooltipIcon
        iconName="fa-file-lines"
        content={
          <span
            className={styles.cancellationDetails}
            data-testid={`${orderId}-cancellation-details`}
          >
            {orderNote && (
              <span className={styles.cancellationOrderNote}>{orderNote}</span>
            )}
            <span>{t('ORDER_CANCELLATION_NOTE')}</span>
            {reasonAndNote.map((line) => (
              <span key={line}>{line}</span>
            ))}
            {cancelledOnBy && (
              <span className={styles.cancellationFooter}>{cancelledOnBy}</span>
            )}
          </span>
        }
        ariaLabel={t('ORDER_CANCELLATION_NOTE')}
        testId={`${orderId}-cancellation-tooltip`}
      />
    );
  };

  return (
    cancellationTooltip() ??
    (note && (
      <TooltipIcon iconName="fa-file-lines" content={note} ariaLabel={note} />
    ))
  );
};

export default OrderNoteTooltip;
