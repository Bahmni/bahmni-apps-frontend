import { useTranslation } from '@bahmni/services';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CancellationDetails } from '../../utils/models';
import CancellationInfo from '../CancellationInfo';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: jest.fn(),
}));

const fullDetails: CancellationDetails = {
  reason: 'Order got cancelled',
  note: 'patient moved away',
  cancelledBy: 'Sarah Johnson',
  cancelledOn: '2026-11-27T12:10:48+00:00',
};

const openTooltip = async (orderId = 'order-1') => {
  await userEvent.click(
    within(screen.getByTestId(`${orderId}-cancellation-tooltip`)).getByRole(
      'button',
    ),
  );
  return screen.findByTestId(`${orderId}-cancellation-details`);
};

const linesOf = (element: HTMLElement) =>
  Array.from(element.children).map((line) => line.textContent);

describe('CancellationInfo', () => {
  beforeEach(() => {
    (useTranslation as jest.Mock).mockReturnValue({
      t: (key: string) => key,
    });
  });

  it('renders the tooltip icon under the order-specific test id', () => {
    render(<CancellationInfo orderId="order-1" details={fullDetails} />);

    expect(screen.getByTestId('order-1-cancellation-tooltip')).toBeVisible();
  });

  it('shows the header, reason, note and a footer with the date and who cancelled', async () => {
    render(<CancellationInfo orderId="order-1" details={fullDetails} />);

    const lines = linesOf(await openTooltip());

    expect(lines).toEqual([
      'ORDER_CANCELLATION_NOTE',
      'Order got cancelled',
      'patient moved away',
      expect.stringMatching(/ORDER_CANCELLED_BY Sarah Johnson$/),
    ]);
    expect(lines[3]).toMatch(/^\d{2}\/\d{2}\/\d{4}/);
  });

  it('shows the note captured at ordering above the cancellation note', async () => {
    render(
      <CancellationInfo
        orderId="order-1"
        details={fullDetails}
        orderNote="please prepare patient"
      />,
    );

    const lines = linesOf(await openTooltip());

    expect(lines[0]).toBe('please prepare patient');
    expect(lines[1]).toBe('ORDER_CANCELLATION_NOTE');
  });

  it('shows the note once when the order note is the cancellation note', async () => {
    render(
      <CancellationInfo
        orderId="order-1"
        details={fullDetails}
        orderNote="patient moved away"
      />,
    );

    const lines = linesOf(await openTooltip());

    expect(lines.filter((line) => line === 'patient moved away')).toHaveLength(
      1,
    );
    expect(lines[0]).toBe('ORDER_CANCELLATION_NOTE');
  });

  it('shows both lines without a duplicate key warning when the reason equals the note', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation();
    render(
      <CancellationInfo
        orderId="order-1"
        details={{ reason: 'Duplicate order', note: 'Duplicate order' }}
      />,
    );

    expect(linesOf(await openTooltip())).toEqual([
      'ORDER_CANCELLATION_NOTE',
      'Duplicate order',
      'Duplicate order',
    ]);
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('shows only the reason when the details carry no note, date or user', async () => {
    render(
      <CancellationInfo
        orderId="order-1"
        details={{ reason: 'Duplicate order' }}
      />,
    );

    expect(linesOf(await openTooltip())).toEqual([
      'ORDER_CANCELLATION_NOTE',
      'Duplicate order',
    ]);
  });

  it('shows only the date in the footer when nobody is recorded as cancelling', async () => {
    render(
      <CancellationInfo
        orderId="order-1"
        details={{ cancelledOn: '2026-11-27T12:10:48+00:00' }}
      />,
    );

    const lines = linesOf(await openTooltip());

    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatch(/^\d{2}\/\d{2}\/\d{4}/);
    expect(lines[1]).not.toContain('ORDER_CANCELLED_BY');
  });

  it('shows only who cancelled in the footer when no date is recorded', async () => {
    render(
      <CancellationInfo
        orderId="order-1"
        details={{ cancelledBy: 'Sarah Johnson' }}
      />,
    );

    expect(linesOf(await openTooltip())).toEqual([
      'ORDER_CANCELLATION_NOTE',
      'ORDER_CANCELLED_BY Sarah Johnson',
    ]);
  });

  it('labels the icon with the translated header', () => {
    render(<CancellationInfo orderId="order-1" details={fullDetails} />);

    expect(
      within(screen.getByTestId('order-1-cancellation-tooltip')).getByLabelText(
        'ORDER_CANCELLATION_NOTE',
      ),
    ).toBeInTheDocument();
  });

  it('renders nothing when the details are empty', () => {
    render(<CancellationInfo orderId="order-1" details={{}} />);

    expect(
      screen.queryByTestId('order-1-cancellation-tooltip'),
    ).not.toBeInTheDocument();
  });

  it('renders nothing when only an order note is given and the details are empty', () => {
    render(
      <CancellationInfo orderId="order-1" details={{}} orderNote="a note" />,
    );

    expect(
      screen.queryByTestId('order-1-cancellation-tooltip'),
    ).not.toBeInTheDocument();
  });
});
