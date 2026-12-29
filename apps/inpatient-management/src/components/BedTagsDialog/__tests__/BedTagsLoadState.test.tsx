import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BedTagsLoadState } from '../BedTagsLoadState';

const renderState = (isPending: boolean, isError: boolean) => {
  const onRetry = jest.fn();
  const view = render(
    <BedTagsLoadState
      isPending={isPending}
      isError={isError}
      onRetry={onRetry}
    />,
  );
  return { ...view, onRetry };
};

describe('BedTagsLoadState', () => {
  it('BM-TAG-09, FR-TAG-019: while the tag list loads it is busy, says "Loading tags..." and shows no error or Retry', () => {
    renderState(true, false);

    const loading = screen.getByTestId('bed-tags-loading-test-id');
    expect(loading).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Loading tags...');
    expect(
      screen.queryByTestId('bed-tags-load-error-test-id'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument();
  });

  it('BM-TAG-10, FR-TAG-019: a failed load shows "Could not load bed tags." as an alert, and Retry calls the retry handler', async () => {
    const { onRetry } = renderState(false, true);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not load bed tags.',
    );
    expect(
      screen.queryByTestId('bed-tags-loading-test-id'),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('FR-TAG-019: once the tags are loaded it renders nothing', () => {
    const { container } = renderState(false, false);

    expect(container).toBeEmptyDOMElement();
  });

  it('FR-TAG-019: pending wins over an earlier error (a refetch after Retry shows the loading state)', () => {
    renderState(true, true);

    expect(screen.getByTestId('bed-tags-loading-test-id')).toBeVisible();
    expect(
      screen.queryByTestId('bed-tags-load-error-test-id'),
    ).not.toBeInTheDocument();
  });
});
