import { getOrderTooltipData } from '../orderTooltip';

describe('getOrderTooltipData', () => {
  const t = (key: string) => key;
  const cancellation = {
    reason: 'Duplicate order',
    note: 'ordered twice',
    cancelledBy: 'Super Man',
    cancelledOn: '2026-11-27T12:10:48+00:00',
  };

  it('returns null when there is no order note and no cancellation', () => {
    expect(getOrderTooltipData(undefined, undefined, t)).toBeNull();
  });

  it('returns only the order note when the order is not cancelled', () => {
    expect(getOrderTooltipData('urgent', undefined, t)).toEqual({
      orderNote: 'urgent',
      cancelledOnBy: '',
      reasonAndNote: [],
    });
  });

  it('keeps the order note and the cancellation lines when the notes differ', () => {
    const data = getOrderTooltipData('urgent', cancellation, t);

    expect(data?.orderNote).toBe('urgent');
    expect(data?.reasonAndNote).toEqual([
      { id: 'reason', text: 'Duplicate order' },
      { id: 'note', text: 'ordered twice' },
    ]);
    expect(data?.cancelledOnBy).toContain('ORDER_CANCELLED_BY Super Man');
  });

  it('drops the order note when it is the same as the cancellation note', () => {
    const data = getOrderTooltipData('ordered twice', cancellation, t);

    expect(data?.orderNote).toBeUndefined();
    expect(data?.reasonAndNote).toHaveLength(2);
  });

  it('leaves out the empty reason, note and footer parts', () => {
    const data = getOrderTooltipData(undefined, { reason: 'Mistake' }, t);

    expect(data?.reasonAndNote).toEqual([{ id: 'reason', text: 'Mistake' }]);
    expect(data?.cancelledOnBy).toBe('');
  });
});
