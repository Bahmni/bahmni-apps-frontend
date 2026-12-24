import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addBedTexts } from '../../bedLayout/__tests__/__mocks__/bedLayoutMocks';
import type { BedListRow } from '../../bedLayout/models';
import { BedList } from '../BedList';

/** Empty values last in both directions, like the host app's rule. */
const compareValues = (a: unknown, b: unknown, direction: 'asc' | 'desc') => {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const ascending = a < b ? -1 : a > b ? 1 : 0;
  return direction === 'desc' ? -ascending : ascending;
};

type Props = Partial<Parameters<typeof BedList>[0]>;

const row = (): BedListRow => ({ Bed: 'G1', Name: 'Jane Doe', Custom: 'x' });

const renderList = (props: Props = {}) =>
  render(
    <BedList
      status="success"
      headings={['Bed', 'Name', 'Custom']}
      rows={[row()]}
      roomName="Room-1"
      compareValues={compareValues}
      onSortChange={jest.fn()}
      onRetry={jest.fn()}
      {...props}
    />,
  );

const idValues = () =>
  screen
    .getAllByTestId(/^table-cell-row-\d+-col:Id$/)
    .map((cell) => cell.textContent);

/** Column headings as shown: the sortable header button prefixes an assistive "Click to sort..." text. */
const shownHeadings = () =>
  screen
    .getAllByRole('columnheader')
    .map((header) =>
      (header.textContent ?? '').replace(
        /^Click to sort rows by .* header in \w+ order/,
        '',
      ),
    );

beforeAll(addBedTexts);

describe('BedList', () => {
  it('shows the headings in the order given, translating the known ones and showing an unknown alias as returned', () => {
    renderList();
    expect(shownHeadings()).toEqual(['Bed', 'Name', 'Custom']);
    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    expect(document.getElementById('bed-list')).not.toBeNull();
  });

  it('a room without patients shows the empty text', () => {
    renderList({ rows: [] });
    expect(
      screen.getByText('There are no patients in this room.'),
    ).toBeInTheDocument();
  });

  it('sorting Id ascending shows 1,2,3 then empty last, descending 3,2,1 then empty, and a third click restores the server order; each change is reported', async () => {
    const onSortChange = jest.fn();
    renderList({
      headings: ['Id'],
      rows: ['3', '', '1', '2'].map((Id) => ({ Id })),
      onSortChange,
    });
    const header = screen.getByRole('button', { name: /Id/ });

    await userEvent.click(header);
    expect(idValues()).toEqual(['1', '2', '3', '']);
    await userEvent.click(header);
    expect(idValues()).toEqual(['3', '2', '1', '']);
    await userEvent.click(header);
    expect(idValues()).toEqual(['3', '', '1', '2']);

    expect(onSortChange.mock.calls).toEqual([
      [{ key: 'Id', direction: 'ASC' }],
      [{ key: 'Id', direction: 'DESC' }],
      [null],
    ]);
  });

  it('a retryable failure shows its translated message with a Retry that calls back; a non-retryable one has no Retry', async () => {
    const onRetry = jest.fn();
    const { unmount } = renderList({
      status: 'error',
      failure: { messageKey: 'INPATIENT_DATA_ERROR_SERVER', retryable: true },
      onRetry,
    });
    expect(
      screen.getByText(/The server could not complete the request/),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    unmount();

    renderList({
      status: 'error',
      failure: { messageKey: 'INPATIENT_DATA_ERROR_SERVER', retryable: false },
    });
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('loading shows the table skeleton and no rows', () => {
    renderList({ status: 'loading' });
    expect(screen.getByTestId('bed-list-test-id-skeleton')).toBeInTheDocument();
    expect(screen.queryByText('Jane Doe')).not.toBeInTheDocument();
  });

  it('without a configured source the list says so and renders no table', () => {
    renderList({ status: 'unavailable', rows: [] });
    expect(
      screen.getByText('The list view is not configured.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
