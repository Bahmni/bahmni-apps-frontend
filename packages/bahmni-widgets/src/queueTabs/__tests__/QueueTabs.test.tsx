import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addQueueTexts } from '../../queueLookup/__tests__/__mocks__/queueMocks';
import { QueueTabLabel } from '../QueueTabLabel';
import { QueueTabs } from '../QueueTabs';

beforeAll(addQueueTexts);

describe('QueueTabLabel', () => {
  it.each([
    [{ kind: 'loading' as const }, '(...)', 'Loading count'],
    [{ kind: 'error' as const }, '(!)', 'Count unavailable'],
    [{ kind: 'ready' as const, count: 1 }, '(1)', '1 patient'],
    [{ kind: 'ready' as const, count: 0 }, '(0)', '0 patients'],
  ])(
    'the count state %j shows %s with the text alternative "%s"',
    (count, text, description) => {
      render(<QueueTabLabel label="Admitted" count={count} />);

      expect(screen.getByText('Admitted')).toBeInTheDocument();
      expect(screen.getByText(text)).toHaveAttribute('aria-hidden', 'true');
      expect(screen.getByText(description)).toBeInTheDocument();
    },
  );

  it('shows the label only without a count', () => {
    render(<QueueTabLabel label="All" />);

    expect(screen.getByText('All')).toBeInTheDocument();
    expect(screen.queryByText(/\(/)).not.toBeInTheDocument();
  });
});

describe('QueueTabs', () => {
  const tabs = [
    { id: 'a', testId: 'tab-a', label: 'First' },
    { id: 'b', testId: 'tab-b', label: 'Second' },
  ];

  it('is a named tab list whose selected tab is the only one with a panel body', () => {
    render(
      <QueueTabs
        tabs={tabs}
        selectedId="b"
        onSelect={jest.fn()}
        renderPanel={(id) => <p>{`Body ${id}`}</p>}
      />,
    );

    expect(
      screen.getByRole('tablist', { name: 'Patient queues' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByTestId('tab-a')).toBeInTheDocument();
    expect(screen.getByText('Body b')).toBeInTheDocument();
    expect(screen.queryByText('Body a')).toBeNull();
  });

  it('selects the first tab when the selected id is unknown', () => {
    render(
      <QueueTabs
        tabs={tabs}
        selectedId="missing"
        onSelect={jest.fn()}
        renderPanel={() => null}
      />,
    );

    expect(screen.getByRole('tab', { name: 'First' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('reports another tab once and nothing for the selected one', async () => {
    const onSelect = jest.fn();
    render(
      <QueueTabs
        tabs={tabs}
        selectedId="a"
        onSelect={onSelect}
        renderPanel={() => null}
      />,
    );

    await userEvent.click(screen.getByRole('tab', { name: 'First' }));
    expect(onSelect).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('tab', { name: 'Second' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('b');
  });
});
