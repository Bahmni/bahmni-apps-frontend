import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTable } from '../DataTable';
import type { DataTableColumn } from '../types';
import '@testing-library/jest-dom';

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

interface Client {
  id: string;
  name: string;
  sex: string;
}

const rows: Client[] = [
  { id: '1', name: 'Naman Shukla', sex: 'Male' },
  { id: '2', name: 'Anika Shukla', sex: 'Female' },
  { id: '3', name: 'Rohan Shukla', sex: 'Male' },
];

const columns: DataTableColumn<Client>[] = [
  { key: 'name', header: 'Name', enableSorting: true },
  { key: 'sex', header: 'Sex' },
];

const renderCell = (row: Client, columnKey: string) =>
  row[columnKey as keyof Client];

const renderTable = (props = {}) =>
  render(
    <DataTable
      ariaLabel="clients"
      columns={columns}
      rows={rows}
      renderCell={renderCell}
      {...props}
    />,
  );

describe('DataTable row selection', () => {
  it('renders no selection action by default', () => {
    renderTable();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });

  describe("rowSelectMode 'single'", () => {
    it('renders one radio per row', () => {
      renderTable({ rowSelectMode: 'single' });
      expect(screen.getAllByRole('radio')).toHaveLength(rows.length);
    });

    it('renders an empty header cell instead of select all', () => {
      renderTable({ rowSelectMode: 'single' });
      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
      const headerCells = screen.getAllByRole('columnheader');
      expect(headerCells).toHaveLength(columns.length + 1);
      expect(headerCells[0]).toHaveTextContent('');
    });

    it('selects a single row at a time', async () => {
      renderTable({ rowSelectMode: 'single' });
      const radios = screen.getAllByRole('radio');

      await userEvent.click(radios[0]);
      expect(radios[0]).toBeChecked();

      await userEvent.click(radios[2]);
      expect(radios[2]).toBeChecked();
      expect(radios[0]).not.toBeChecked();
      expect(radios[1]).not.toBeChecked();
    });

    it('reports the selected row through select handler', async () => {
      const onRowSelectionChange = jest.fn();
      renderTable({ rowSelectMode: 'single', onRowSelectionChange });

      await userEvent.click(screen.getAllByRole('radio')[1]);
      expect(onRowSelectionChange).toHaveBeenLastCalledWith([rows[1]]);

      await userEvent.click(screen.getAllByRole('radio')[2]);
      expect(onRowSelectionChange).toHaveBeenLastCalledWith([rows[2]]);
    });
  });

  describe("rowSelectMode 'multi'", () => {
    it('renders a checkbox per row plus select all', () => {
      renderTable({ rowSelectMode: 'multi' });
      expect(screen.queryAllByRole('radio')).toHaveLength(0);
      expect(screen.getAllByRole('checkbox')).toHaveLength(rows.length + 1);
    });

    it('selects several rows and reports them all', async () => {
      const onRowSelectionChange = jest.fn();
      renderTable({ rowSelectMode: 'multi', onRowSelectionChange });
      const boxes = screen.getAllByRole('checkbox');

      await userEvent.click(boxes[1]);
      await userEvent.click(boxes[3]);

      expect(onRowSelectionChange).toHaveBeenLastCalledWith([rows[0], rows[2]]);
    });

    it('selects every row from select all', async () => {
      const onRowSelectionChange = jest.fn();
      renderTable({ rowSelectMode: 'multi', onRowSelectionChange });

      await userEvent.click(screen.getAllByRole('checkbox')[0]);

      expect(onRowSelectionChange).toHaveBeenLastCalledWith(rows);
    });
  });

  describe('with expandable rows', () => {
    const renderExpandable = () =>
      renderTable({
        rowSelectMode: 'single',
        renderExpandedContent: (row: Client) => (
          <tr>
            <td>Details for {row.name}</td>
          </tr>
        ),
        shouldRowBeExpandable: (row: Client) => row.id !== '2',
      });

    it('highlights a selected expandable row', async () => {
      renderExpandable();
      const row = screen.getByTestId('table-row-1');
      expect(row).not.toHaveClass('selectedRow');

      await userEvent.click(screen.getAllByRole('radio')[0]);

      expect(row).toHaveClass('selectedRow');
      expect(screen.getByTestId('table-row-3')).not.toHaveClass('selectedRow');
    });

    it('highlights a selected non-expandable row in an expandable table', async () => {
      renderExpandable();

      await userEvent.click(screen.getAllByRole('radio')[1]);

      expect(screen.getByTestId('table-row-2')).toHaveClass('selectedRow');
    });
  });

  it('keeps the filter row aligned with the selection column', async () => {
    const filterable: DataTableColumn<Client>[] = [
      { key: 'name', header: 'Name', enableFiltering: true },
      { key: 'sex', header: 'Sex' },
    ];
    renderTable({
      rowSelectMode: 'single',
      columns: filterable,
      dataTestId: 'tbl',
    });
    await userEvent.click(screen.getByRole('button', { name: /filter/i }));

    expect(
      screen.getByTestId('tbl-filter-row').querySelectorAll('td'),
    ).toHaveLength(filterable.length + 1);
  });
});
