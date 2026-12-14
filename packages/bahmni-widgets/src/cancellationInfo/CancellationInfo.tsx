import { TooltipIcon } from '@bahmni/design-system';
import { formatDateTime, useTranslation } from '@bahmni/services';
import React from 'react';
import type { CancellationDetails } from '../utils/models';
import styles from './CancellationInfo.module.scss';

interface CancellationInfoProps {
  orderId: string;
  details: CancellationDetails;
  /** The note captured when the order was placed, shown above the cancellation note. */
  orderNote?: string;
}

/**
 * Tooltip icon that shows why, when and by whom an order was cancelled.
 * Renders nothing when the details carry nothing to show.
 */
const CancellationInfo: React.FC<CancellationInfoProps> = ({
  orderId,
  details,
  orderNote,
}) => {
  const { t } = useTranslation();

  const cancelledOn =
    details.cancelledOn &&
    formatDateTime(details.cancelledOn, t).formattedResult;
  const cancelledOnBy = [
    cancelledOn,
    details.cancelledBy && `${t('ORDER_CANCELLED_BY')} ${details.cancelledBy}`,
  ]
    .filter(Boolean)
    .join(' ');

  const reasonAndNote = [details.reason, details.note].filter(Boolean);
  if (reasonAndNote.length === 0 && !cancelledOnBy) return null;

  // The order note is the cancellation note when the note was entered at cancellation; show it once.
  const distinctOrderNote = orderNote !== details.note ? orderNote : undefined;

  return (
    <TooltipIcon
      iconName="fa-file-lines"
      content={
        <span
          className={styles.cancellationDetails}
          data-testid={`${orderId}-cancellation-details`}
        >
          {distinctOrderNote && (
            <span className={styles.cancellationOrderNote}>
              {distinctOrderNote}
            </span>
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

export default CancellationInfo;
