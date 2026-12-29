import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueueConfigState } from '../QueueConfigState';

describe('QueueConfigState', () => {
  it('FR-QUEUE-001: while the queue definitions load it shows the loading indicator and no message or Retry', () => {
    render(<QueueConfigState kind="loading" onRetry={jest.fn()} />);

    expect(screen.getByTestId('queue-config-loading-test-id')).toBeVisible();
    expect(
      screen.queryByTestId('queue-config-error-test-id'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument();
  });

  it('BM-QUEUE-07: when the definitions fail to load it shows the alert and Retry, which reloads only the definitions', async () => {
    const onRetry = jest.fn();
    render(<QueueConfigState kind="error" onRetry={onRetry} />);

    const region = screen.getByTestId('queue-config-error-test-id');
    expect(region).toHaveTextContent('Request failed');
    expect(region).toHaveTextContent('Could not load queue configuration.');
    expect(screen.getByRole('alert')).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('BM-QUEUE-06: when no queue is permitted it says so in a status line, with no Retry', () => {
    render(<QueueConfigState kind="none" onRetry={jest.fn()} />);

    expect(screen.getByRole('status')).toBe(
      screen.getByTestId('queue-none-available-test-id'),
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'No patient queues are available for your account',
    );
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument();
  });
});
