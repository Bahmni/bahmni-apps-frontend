import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { BED_LIST_ERROR_TEST_ID } from '../../../constants/bed';
import { failedRequest } from '../../WardView/__tests__/wardViewFixtures';
import { BedListPane } from '../BedListPane';

type List = ComponentProps<typeof BedListPane>['list'];

const ROWS = [
  { Bed: 'B1', Name: 'Jane Doe' },
  { Bed: 'B2', Name: 'Omar Haddad' },
];

/** A room list view as `useRoomListView` returns it; each test overrides only what it is about. */
const makeList = (
  overrides: Partial<Record<keyof List, unknown>> = {},
  query: Record<string, unknown> = {},
): List =>
  ({
    status: 'success',
    data: { headings: ['Bed', 'Name'], rows: ROWS },
    tableKey: 'W1:Room-1',
    setSort: jest.fn(),
    printContext: null,
    query: { isError: false, error: null, refetch: jest.fn(), ...query },
    ...overrides,
  }) as unknown as List;

const renderPane = (list: List) =>
  render(<BedListPane list={list} roomName="Room-1" />);

describe('BedListPane', () => {
  it('BM-BED-30: shows the headings and the rows of the room list as returned, and no error', () => {
    renderPane(makeList());

    expect(screen.getByRole('columnheader', { name: /Bed/ })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: /Name/ })).toBeVisible();
    expect(screen.getByText('Jane Doe')).toBeVisible();
    expect(screen.getByText('Omar Haddad')).toBeVisible();
    expect(
      screen.queryByTestId(BED_LIST_ERROR_TEST_ID),
    ).not.toBeInTheDocument();
  });

  it('BM-BED-31: a room without patients shows the empty message', () => {
    renderPane(makeList({ data: { headings: ['Bed', 'Name'], rows: [] } }));

    expect(
      screen.getByText('There are no patients in this room.'),
    ).toBeVisible();
  });

  it('BM-BED-29: without a configured list source the pane says the list view is not configured', () => {
    renderPane(makeList({ status: 'unavailable', data: undefined }));

    expect(screen.getByText('The list view is not configured.')).toBeVisible();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('BM-BED-35: while the list loads it shows neither rows nor an error nor Retry', () => {
    renderPane(makeList({ status: 'loading', data: undefined }));

    expect(screen.queryByText('Jane Doe')).not.toBeInTheDocument();
    expect(
      screen.queryByTestId(BED_LIST_ERROR_TEST_ID),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument();
  });

  it('BM-BED-34: a server failure without earlier rows shows its message in the table and Retry refetches once', async () => {
    const refetch = jest.fn();
    renderPane(
      makeList(
        { status: 'error', data: undefined },
        { isError: true, error: failedRequest(500), refetch },
      ),
    );

    expect(
      screen.getByText(
        'The server could not complete the request. Please try again.',
      ),
    ).toBeVisible();
    // No earlier rows: the error stays inside the table, not in the separate notification.
    expect(
      screen.queryByTestId(BED_LIST_ERROR_TEST_ID),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('BM-BED-34: a permission failure (403) gives no Retry, because a retry cannot fix it', () => {
    renderPane(
      makeList(
        { status: 'error', data: undefined },
        { isError: true, error: failedRequest(403) },
      ),
    );

    expect(
      screen.getByText(
        'You do not have permission to view this information. Contact your administrator.',
      ),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument();
  });

  it('BM-BED-35, BM-BED-34: a failed refetch keeps the earlier rows and shows the error beside them with its own Retry', async () => {
    const refetch = jest.fn();
    renderPane(
      makeList(
        { status: 'success' },
        { isError: true, error: failedRequest(500), refetch },
      ),
    );

    expect(screen.getByText('Jane Doe')).toBeVisible();
    const error = screen.getByTestId(BED_LIST_ERROR_TEST_ID);
    expect(within(error).getByText('Request failed')).toBeVisible();

    await userEvent.click(within(error).getByRole('button', { name: 'Retry' }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
