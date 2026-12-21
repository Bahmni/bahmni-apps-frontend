import { TooltipIcon } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import React from 'react';
import {
  CancellationDetails,
  getOrderTooltipData,
  hasCancellationDetails,
} from '../../utils/Investigations';
import styles from './styles/OrderNoteTooltip.module.scss';

interface OrderNoteTooltipProps {
  orderId: string;
  note?: string;
  isCancelled: boolean;
  cancellationDetails?: CancellationDetails;
}

const OrderNoteTooltip: React.FC<OrderNoteTooltipProps> = ({
  orderId,
  note,
  isCancelled,
  cancellationDetails,
}) => {
  const { t } = useTranslation();

  const cancellationData =
    isCancelled && hasCancellationDetails(cancellationDetails)
      ? cancellationDetails
      : undefined;
  const tooltipData = getOrderTooltipData(note, cancellationData, t);
  if (!tooltipData) return null;
  const { orderNote, cancelledOnBy, reasonAndNote } = tooltipData;

  return (
    <TooltipIcon
      iconName="fa-file-lines"
      content={
        <span
          className={styles.tooltipContent}
          data-testid={`${orderId}-note-tooltip-content`}
        >
          {orderNote && (
            <span className={styles.cancellationOrderNote}>{orderNote}</span>
          )}
          {cancellationData && (
            <>
              <span>{t('ORDER_CANCELLATION_NOTE')}</span>
              {reasonAndNote.map(({ id, text }) => (
                <span key={id}>{text}</span>
              ))}
              {cancelledOnBy && (
                <span className={styles.cancellationFooter}>
                  {cancelledOnBy}
                </span>
              )}
            </>
          )}
        </span>
      }
      ariaLabel={t('ORDER_NOTE')}
      testId={`${orderId}-note-tooltip`}
    />
  );
};

export default OrderNoteTooltip;
