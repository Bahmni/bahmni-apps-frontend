import { useTranslation } from '@bahmni/services';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CancellationDetails } from '../../orderActions';
import OrderNoteTooltip from '../OrderNoteTooltip';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: jest.fn(),
}));

const cancellation: CancellationDetails = {
  reason: 'Duplicate order',
  note: 'ordered twice',
  cancelledBy: 'Sarah Johnson',
  cancelledOn: '2026-11-27T12:10:48+00:00',
};

describe('OrderNoteTooltip', () => {
  beforeEach(() => {
    (useTranslation as jest.Mock).mockReturnValue({ t: (key: string) => key });
  });

  it('shows the cancellation reason, note, and who cancelled it and when', async () => {
    render(
      <OrderNoteTooltip
        orderId="order-1"
        status="revoked"
        cancellation={cancellation}
      />,
    );

    await userEvent.click(
      within(screen.getByTestId('order-1-cancellation-tooltip')).getByRole(
        'button',
      ),
    );

    const lines = Array.from(
      screen.getByTestId('order-1-cancellation-details').children,
    ).map((line) => line.textContent);
    expect(lines).toEqual([
      'ORDER_CANCELLATION_NOTE',
      'Duplicate order',
      'ordered twice',
      expect.stringMatching(/ORDER_CANCELLED_BY Sarah Johnson$/),
    ]);
  });

  it('shows the order note when the order is not cancelled', async () => {
    render(
      <OrderNoteTooltip
        orderId="order-1"
        status="active"
        note="please prepare patient"
        cancellation={cancellation}
      />,
    );

    expect(
      screen.queryByTestId('order-1-cancellation-tooltip'),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByText('please prepare patient')).toBeInTheDocument();
  });

  it('shows the order note when a cancelled order has no cancellation details', async () => {
    render(
      <OrderNoteTooltip
        orderId="order-1"
        status="revoked"
        note="please prepare patient"
      />,
    );

    expect(
      screen.queryByTestId('order-1-cancellation-tooltip'),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByText('please prepare patient')).toBeInTheDocument();
  });
});
