import { render, screen } from '@testing-library/react';
import { PendingAssignmentBanner } from '../PendingAssignmentBanner';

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
});
