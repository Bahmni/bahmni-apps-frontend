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
});
