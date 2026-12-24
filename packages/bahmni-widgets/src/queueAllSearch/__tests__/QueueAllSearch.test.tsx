import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  addQueueTexts,
  queueTileRow,
} from '../../queueLookup/__tests__/__mocks__/queueMocks';
import { QueueAllSearch, type QueueAllSearchProps } from '../QueueAllSearch';

const renderSearch = (props: Partial<QueueAllSearchProps> = {}) =>
  render(
    <QueueAllSearch
      inputId="search-input"
      placeholder="Search Name/Bahmni Id"
      rows={[]}
      isPending={false}
      isSuccess={false}
      isOpeningSingleRow={false}
      showExtraId={false}
      onSearch={jest.fn()}
      onOpen={jest.fn()}
      {...props}
    />,
  );

const input = () => screen.getByRole('textbox', { name: /Search Name/ });
const searchButton = () => screen.getByRole('button', { name: 'Search' });

beforeAll(addQueueTexts);

describe('QueueAllSearch', () => {
  it('names the input by the placeholder and keeps Search disabled for an empty or whitespace-only term', async () => {
    const onSearch = jest.fn();
    renderSearch({ onSearch });

    expect(input()).toHaveAttribute('id', 'search-input');
    expect(searchButton()).toBeDisabled();
    await userEvent.type(input(), '   {Enter}');
    expect(searchButton()).toBeDisabled();
    expect(onSearch).not.toHaveBeenCalled();

    await userEvent.type(input(), 'Ann');
    expect(searchButton()).toBeEnabled();
  });

  it('submits the trimmed term, with the button or Enter', async () => {
    const onSearch = jest.fn();
    renderSearch({ onSearch });

    await userEvent.type(input(), '  Ann ');
    await userEvent.click(searchButton());
    await userEvent.type(input(), '{Enter}');

    expect(onSearch).toHaveBeenCalledTimes(2);
    expect(onSearch).toHaveBeenNthCalledWith(1, 'Ann');
  });

  it('shows the Searching indicator and a disabled Search while a search is in flight', async () => {
    renderSearch({ isPending: true });
    await userEvent.type(input(), 'Ann');

    expect(screen.getByText('Searching')).toBeInTheDocument();
    expect(searchButton()).toBeDisabled();
  });

  it('shows "No results found" for an empty successful answer, and no tile while the only result is being opened', () => {
    const { rerender } = renderSearch({ isSuccess: true });
    expect(screen.getByRole('status')).toHaveTextContent('No results found');

    rerender(
      <QueueAllSearch
        inputId="search-input"
        placeholder="Search"
        rows={[queueTileRow('P1')]}
        isPending={false}
        isSuccess
        isOpeningSingleRow
        showExtraId={false}
        onSearch={jest.fn()}
        onOpen={jest.fn()}
      />,
    );
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('button', { name: /Name P1/ })).toBeNull();
  });

  it('shows the results as tiles that open their own patient', async () => {
    const onOpen = jest.fn();
    const rows = [queueTileRow('P1'), queueTileRow('P2')];
    renderSearch({ rows, isSuccess: true, showExtraId: true, onOpen });

    await userEvent.click(
      screen.getByRole('button', { name: 'Name P2, EXTRA-P2' }),
    );

    expect(onOpen).toHaveBeenCalledWith(rows[1]);
  });
});
