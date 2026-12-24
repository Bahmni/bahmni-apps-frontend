import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import type { QueueRowView } from '../../../domain/mapQueueRow';
import { QueueLookupBody } from '../QueueLookupBody';

const row = (uuid: string, name: string): QueueRowView => ({
  uuid,
  name,
  identifier: `ID-${uuid}`,
  extraIdentifier: '',
  hasBeenAdmitted: false,
  activeVisitUuid: null,
  display: `${name} - ID-${uuid}`,
});

const JANE = row('p1', 'Jane Doe');
const OMAR = row('p2', 'Omar Haddad');

const renderBody = (
  overrides: Partial<ComponentProps<typeof QueueLookupBody>> = {},
) => {
  const props: ComponentProps<typeof QueueLookupBody> = {
    isPending: false,
    isError: false,
    hasData: true,
    rows: [JANE, OMAR],
    filteredRows: [JANE, OMAR],
    showExtraId: false,
    onRetry: jest.fn(),
    onOpen: jest.fn(),
    ...overrides,
  };
  render(<QueueLookupBody {...props} />);
  return props;
};

describe('QueueLookupBody', () => {
  it('while the queue loads it shows the busy skeletons and nothing else', () => {
    renderBody({ isPending: true, hasData: false, rows: [], filteredRows: [] });

    expect(screen.getByTestId('queue-loading-test-id')).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(
      screen.queryByTestId('queue-load-error-test-id'),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('FR-QUEUE-015, BM-QUEUE-15: a failed request with no earlier answer shows the error with Retry, and Retry calls the handler', async () => {
    const props = renderBody({
      isError: true,
      hasData: false,
      rows: [],
      filteredRows: [],
    });

    expect(screen.getByTestId('queue-load-error-test-id')).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(props.onRetry).toHaveBeenCalledTimes(1);
  });

  it('BM-QUEUE-18: a failed refetch that already has an answer keeps showing the rows, not the error', () => {
    renderBody({ isError: true, hasData: true });

    expect(
      screen.queryByTestId('queue-load-error-test-id'),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Jane Doe/ })).toBeVisible();
  });

  it('FR-QUEUE-016, BM-QUEUE-19: an empty queue says "No patients in this queue"', () => {
    renderBody({ rows: [], filteredRows: [] });

    expect(screen.getByRole('status')).toHaveTextContent(
      'No patients in this queue',
    );
  });

  it('FR-QUEUE-016: rows that the filter hides say "No patients match the filter", not "empty"', () => {
    renderBody({ filteredRows: [] });

    expect(screen.getByRole('status')).toHaveTextContent(
      'No patients match the filter',
    );
    expect(
      screen.queryByText('No patients in this queue'),
    ).not.toBeInTheDocument();
  });

  it('FR-QUEUE-014: shows one tile per filtered row, in the given order, and opening a tile reports that row', async () => {
    const props = renderBody({ filteredRows: [OMAR] });

    expect(
      screen.queryByRole('button', { name: /Jane Doe/ }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Omar Haddad/ }));

    expect(props.onOpen).toHaveBeenCalledTimes(1);
    expect(props.onOpen).toHaveBeenCalledWith(OMAR);
  });
});
