import { formatDateTime } from '@bahmni/services';

interface OrderTooltipCancellation {
  readonly reason?: string;
  readonly note?: string;
  readonly cancelledBy?: string;
  readonly cancelledOn?: string;
}

export interface OrderTooltipData {
  readonly orderNote?: string;
  readonly cancelledOnBy: string;
  readonly reasonAndNote: { id: string; text?: string }[];
}

export const getOrderTooltipData = (
  note: string | undefined,
  cancellationData: OrderTooltipCancellation | undefined,
  t: (key: string) => string,
): OrderTooltipData | null => {
  const orderNote = note !== cancellationData?.note ? note : undefined;
  if (!orderNote && !cancellationData) return null;

  const cancelledOn =
    cancellationData?.cancelledOn &&
    formatDateTime(cancellationData.cancelledOn, t).formattedResult;
  const cancelledOnBy = [
    cancelledOn,
    cancellationData?.cancelledBy &&
      `${t('ORDER_CANCELLED_BY')} ${cancellationData.cancelledBy}`,
  ]
    .filter(Boolean)
    .join(' ');
  const reasonAndNote = [
    { id: 'reason', text: cancellationData?.reason },
    { id: 'note', text: cancellationData?.note },
  ].filter(({ text }) => text);

  return { orderNote, cancelledOnBy, reasonAndNote };
};
