import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { QueueDefinition } from '../../../types/queue';
import { QueueTabs } from '../QueueTabs';

// The selection hook is stateful here so a click on a tab really changes the selected queue.
jest.mock('../../../hooks/useQueueSelection', () => ({
  useQueueSelection: (visible: Array<{ id: string }>) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useState: useS } = require('react');
    const [selectedId, select] = useS(visible[0]?.id ?? '');
    return { selectedId, select };
  },
}));
jest.mock('../../QueueTabLabel', () => ({
  QueueTabLabel: ({
    definition,
    filterText,
  }: {
    definition: { id: string };
    filterText: string;
  }) => (
    <span>{`${definition.id}${filterText ? ` [${filterText}]` : ''}`}</span>
  ),
}));
jest.mock('../../QueueLookupPanel', () => ({
  QueueLookupPanel: ({
    definition,
    filterText,
    onFilterChange,
  }: {
    definition: { id: string };
    filterText: string;
    onFilterChange: (text: string) => void;
  }) => (
    <div data-testid="lookup-panel">
      <span data-testid="lookup-id">{definition.id}</span>
      <span data-testid="lookup-filter">{filterText}</span>
      <button type="button" onClick={() => onFilterChange('abc')}>
        type abc
      </button>
    </div>
  ),
}));
jest.mock('../../QueueAllSearch', () => ({
  QueueAllSearch: ({ definition }: { definition: { id: string } }) => (
    <div data-testid="all-panel">{definition.id}</div>
  ),
}));

const lookup = (id: string): QueueDefinition => ({
  id,
  searchHandler: `${id}.sql`,
});
const ALL: QueueDefinition = { id: 'all' };

describe('QueueTabs', () => {
  it('FR-QUEUE-004: one tab per visible queue, in the given order, the first selected', () => {
    render(
      <QueueTabs visible={[lookup('toAdmit'), lookup('admitted'), ALL]} />,
    );

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'toAdmit',
      'admitted',
      'all',
    ]);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
  });

  it('FR-QUEUE-004: a queue with a searchHandler gets the lookup panel, the All queue the search panel', async () => {
    render(<QueueTabs visible={[lookup('toAdmit'), ALL]} />);

    expect(screen.getByTestId('lookup-id')).toHaveTextContent('toAdmit');
    expect(screen.queryByTestId('all-panel')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'all' }));

    expect(screen.getByTestId('all-panel')).toHaveTextContent('all');
    expect(screen.queryByTestId('lookup-panel')).not.toBeInTheDocument();
  });

  it('FR-QUEUE-012: the filter text belongs to the queue it was typed on: shown on that tab label and panel, cleared on another tab', async () => {
    render(<QueueTabs visible={[lookup('toAdmit'), lookup('admitted')]} />);

    await userEvent.click(screen.getByRole('button', { name: 'type abc' }));
    expect(screen.getByTestId('lookup-filter')).toHaveTextContent('abc');
    expect(screen.getByRole('tab', { name: 'toAdmit [abc]' })).toBeVisible();

    await userEvent.click(screen.getByRole('tab', { name: 'admitted' }));
    expect(screen.getByTestId('lookup-id')).toHaveTextContent('admitted');
    expect(screen.getByTestId('lookup-filter')).toBeEmptyDOMElement();
    // The first queue's label no longer carries the text: it is shown for the selected queue only.
    expect(screen.getByRole('tab', { name: 'toAdmit' })).toBeVisible();
  });
});
