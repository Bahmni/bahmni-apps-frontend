import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  LIVE_HEADINGS,
  liveRow,
  setTestLanguage,
} from '../../../pages/__tests__/bedPageFixtures';
import type { TableRow } from '../../../services/wardList/models';
import { failedRequest } from '../../WardView/__tests__/wardViewFixtures';
import { BedList } from '../BedList';

type Props = Partial<Parameters<typeof BedList>[0]>;

const renderList = (props: Props = {}) =>
  render(
    <BedList
      status="success"
      headings={LIVE_HEADINGS}
      rows={[liveRow()]}
      roomName="Room-1"
      error={null}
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

afterEach(async () => {
  await setTestLanguage('en');
});

describe('BedList', () => {
  it('DEF-DATA-17, BM-BED-30: shows the 16 LIVE headings in order with unformatted values; in Spanish the known ones translate and an unknown alias shows as returned', async () => {
    const { unmount } = renderList();
    expect(shownHeadings()).toEqual(LIVE_HEADINGS);
    expect(screen.getByText('18 Dec 26 05:44 AM')).toBeInTheDocument();
    unmount();

    await setTestLanguage('es');
    renderList({
      headings: [
        'Bed',
        'Name',
        'Id',
        'Gender',
        'Age',
        'Admission By',
        'Custom Col',
      ],
      rows: [{ ...liveRow(), 'Custom Col': 'x' } as TableRow],
    });
    expect(shownHeadings()).toEqual([
      'Cama',
      'Nombre',
      'ID',
      'Género',
      'Edad',
      'Ingresado por',
      'Custom Col',
    ]);
  });

  it('DEF-BED-12, BM-BED-31: a room without patients shows the corrected empty text', () => {
    renderList({ rows: [] });
    expect(
      screen.getByText('There are no patients in this room.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('There are no patient.')).not.toBeInTheDocument();
  });

  it('DEF-BED-09, BM-BED-32: sorting Id ascending shows 1,2,3 then empty last, descending 3,2,1 then empty, and a third click restores the server order; each change is reported', async () => {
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

  it('BM-BED-34: a server error shows its message with a Retry below the table; a 403 shows the forbidden text without Retry', () => {
    const { unmount } = renderList({
      status: 'error',
      error: failedRequest(500),
    });
    expect(
      screen.getByText(/The server could not complete the request/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
    unmount();

    renderList({ status: 'error', error: failedRequest(403) });
    expect(screen.getByText(/You do not have permission/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('BM-BED-35: loading shows the table skeleton and no rows', () => {
    renderList({ status: 'loading' });
    expect(screen.getByTestId('bed-list-test-id-skeleton')).toBeInTheDocument();
    expect(screen.queryByText('Jane Doe')).not.toBeInTheDocument();
  });

  it('DEF-BED-10: without a configured handler the list says it is not configured and renders no table', () => {
    renderList({ status: 'unavailable', rows: [] });
    expect(
      screen.getByText('The list view is not configured.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
