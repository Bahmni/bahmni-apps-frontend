import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { failedRequest } from '../../WardView/__tests__/wardViewFixtures';
import { WardDataError } from '../WardDataError';

const renderError = (error: unknown) => {
  const onRetry = jest.fn();
  render(
    <WardDataError
      error={error}
      testId="ward-error-test-id"
      onRetry={onRetry}
    />,
  );
  return { onRetry, region: screen.getByTestId('ward-error-test-id') };
};

describe('WardDataError', () => {
  it.each([
    [500, 'The server could not complete the request. Please try again.'],
    [404, 'The requested information does not exist.'],
  ])(
    'shows the localized message of a %i failure under the title',
    (status, message) => {
      const { region } = renderError(failedRequest(status));

      expect(within(region).getByText('Request failed')).toBeVisible();
      expect(within(region).getByText(message)).toBeVisible();
    },
  );

  it('BM-WARD-26: a server failure offers Retry, which calls the retry handler', async () => {
    const { onRetry, region } = renderError(failedRequest(500));

    await userEvent.click(
      within(region).getByRole('button', { name: 'Retry' }),
    );

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('BM-WARD-25: a 403 gives the permission message and no Retry, because a retry cannot fix it', () => {
    const { region } = renderError(failedRequest(403));

    expect(
      within(region).getByText(
        'You do not have permission to view this information. Contact your administrator.',
      ),
    ).toBeVisible();
    expect(
      within(region).queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument();
  });

  it('BM-WARD-28: a failure with no HTTP response (network) is retryable', () => {
    const { region } = renderError(failedRequest());

    expect(within(region).getByRole('button', { name: 'Retry' })).toBeVisible();
  });

  it('uses the given test id, so a list error and a detail error can show together', () => {
    render(
      <>
        <WardDataError
          error={failedRequest(500)}
          testId="a-test-id"
          onRetry={jest.fn()}
        />
        <WardDataError
          error={failedRequest(500)}
          testId="b-test-id"
          onRetry={jest.fn()}
        />
      </>,
    );

    expect(screen.getByTestId('a-test-id')).toBeVisible();
    expect(screen.getByTestId('b-test-id')).toBeVisible();
  });
});
