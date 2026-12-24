import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueueLoadError } from '../QueueLoadError';

describe('QueueLoadError', () => {
  it('FR-QUEUE-015: shows the failed-queue alert with its title and message', () => {
    render(<QueueLoadError onRetry={jest.fn()} />);

    const region = screen.getByTestId('queue-load-error-test-id');
    expect(region).toHaveTextContent('Request failed');
    expect(region).toHaveTextContent('Could not load this queue.');
    expect(screen.getByRole('alert')).toBeVisible();
  });

  it('BM-QUEUE-16: Retry calls the retry handler once per click', async () => {
    const onRetry = jest.fn();
    render(<QueueLoadError onRetry={onRetry} />);

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(2);
  });
});
