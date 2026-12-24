import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PendingAssignmentBanner } from '../PendingAssignmentBanner';
import { addAdtTexts } from './__mocks__/adtTexts';

beforeAll(addAdtTexts);

const renderBanner = (isPending = false) => {
  const props = {
    bedNumber: 'G4',
    isPending,
    onRetry: jest.fn(),
    onDismiss: jest.fn(),
  };
  render(<PendingAssignmentBanner {...props} />);
  return props;
};

describe('PendingAssignmentBanner', () => {
  it('FR-ADMIT-017: while a chain runs both buttons are disabled', () => {
    renderBanner(true);

    expect(
      screen.getByRole('button', { name: 'Retry bed assignment' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeDisabled();
  });

  it('FR-ADMIT-016: shows the bed in an alert and the two buttons call their handlers', async () => {
    const props = renderBanner();

    expect(screen.getByRole('alert')).toHaveTextContent(
      'bed G4 could not be assigned',
    );
    expect(
      screen.getByTestId('pending-assignment-banner-test-id'),
    ).toHaveAttribute('id', 'pending-assignment-banner');
    await userEvent.click(
      screen.getByRole('button', { name: 'Retry bed assignment' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(props.onRetry).toHaveBeenCalledTimes(1);
    expect(props.onDismiss).toHaveBeenCalledTimes(1);
  });

  it('BM-XFER-29: the transfer copy variant names both beds, its own labels and id', async () => {
    const onRetry = jest.fn();
    const onDismiss = jest.fn();
    render(
      <PendingAssignmentBanner
        id="pending-move-banner"
        bedNumber="G3"
        messageKey="INPATIENT_XFER_PARTIAL_FAILURE"
        messageValues={{ bedNumber: 'G3', currentBedNumber: 'G2' }}
        retryKey="INPATIENT_XFER_RETRY_ASSIGN"
        dismissKey="INPATIENT_XFER_DISMISS"
        isPending={false}
        onRetry={onRetry}
        onDismiss={onDismiss}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('bed G3 could not be assigned');
    expect(alert).toHaveTextContent('still in bed G2');
    expect(screen.getByTestId('pending-move-banner-test-id')).toHaveAttribute(
      'id',
      'pending-move-banner',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Retry bed move' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
