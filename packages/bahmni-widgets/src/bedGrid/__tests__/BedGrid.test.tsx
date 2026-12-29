import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  addBedTexts,
  availableBed,
  bedPatient,
  gridOf,
  occupiedBed,
  viewOf,
} from '../../bedLayout/__tests__/__mocks__/bedLayoutMocks';
import type { BedLayoutItem } from '../../bedLayout/models';
import { BedGrid } from '../BedGrid';

const roomBeds = (): BedLayoutItem[] => [
  availableBed(1),
  occupiedBed(2, bedPatient('P2', { identifier: 'ABC200002' })),
  availableBed(3),
  availableBed(4),
  availableBed(5),
];

interface GridProps {
  beds?: BedLayoutItem[];
  selectedBedId?: number | null;
  currentBedId?: number | null;
  onSelect?: jest.Mock;
}

const renderGrid = ({
  beds = roomBeds(),
  selectedBedId = null,
  currentBedId = null,
  onSelect = jest.fn(),
}: GridProps = {}) => {
  const element = (items: BedLayoutItem[]) => (
    <BedGrid
      grid={gridOf(items)}
      roomName="Room-1"
      selectedBedId={selectedBedId}
      currentBedId={currentBedId}
      getBedView={viewOf}
      onSelect={onSelect}
    />
  );
  const view = render(element(beds));
  return {
    ...view,
    onSelect,
    rerenderBeds: (items: BedLayoutItem[]) => view.rerender(element(items)),
  };
};

beforeAll(addBedTexts);

describe('BedGrid', () => {
  it('five beds appear in order with their numbers; the occupied one shows its identifier, the others "Available"', () => {
    renderGrid();
    const group = screen.getByRole('toolbar', { name: 'Beds in Room-1' });
    const buttons = within(group).getAllByRole('button');

    expect(group).toHaveAttribute('id', 'bed-grid');
    expect(group).toHaveAttribute('data-testid', 'bed-grid-test-id');
    expect(buttons).toHaveLength(5);
    expect(buttons.map((button) => button.getAttribute('data-bed-id'))).toEqual(
      ['1', '2', '3', '4', '5'],
    );
    buttons.forEach((button, index) =>
      expect(button).toHaveTextContent(`G${index + 1}`),
    );
    expect(buttons[1]).toHaveTextContent('ABC200002');
    [0, 2, 3, 4].forEach((index) =>
      expect(buttons[index]).toHaveTextContent('Available'),
    );
  });

  it('beds at (1,1), (1,3) and (2,2) give a 2x3 grid whose gaps are aria-hidden, non-focusable spacers', () => {
    renderGrid({
      beds: [
        availableBed(1, { rowNumber: 1, columnNumber: 1 }),
        availableBed(2, { rowNumber: 1, columnNumber: 3 }),
        availableBed(3, { rowNumber: 2, columnNumber: 2 }),
      ],
    });
    const group = screen.getByRole('toolbar');

    expect(group.children).toHaveLength(2);
    expect(group.children[0].children).toHaveLength(3);
    expect(group.children[1].children).toHaveLength(3);
    const spacers = ['1-2', '2-1', '2-3'].map((key) =>
      screen.getByTestId(`bed-spacer-${key}-test-id`),
    );
    spacers.forEach((spacer) => {
      expect(spacer).toHaveAttribute('aria-hidden', 'true');
      expect(spacer.querySelector('button')).toBeNull();
    });
    expect(within(group).getAllByRole('button')).toHaveLength(3);
  });

  it('a room without beds shows the empty text and no bed', () => {
    renderGrid({ beds: [] });
    expect(screen.getByText('This room has no beds.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('Tab visits every bed in row-major order and Enter or Space selects the focused bed', async () => {
    const onSelect = jest.fn();
    renderGrid({ onSelect });

    await userEvent.tab();
    expect(screen.getByRole('button', { name: /Bed G1/ })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: /Bed G2/ })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');

    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onSelect.mock.calls[0][0]).toMatchObject({ bedId: 2 });
    for (let i = 0; i < 3; i += 1) await userEvent.tab();
    expect(screen.getByRole('button', { name: /Bed G5/ })).toHaveFocus();
  });

  it('the selected and the current bed are marked on their cells only', () => {
    renderGrid({ selectedBedId: 2, currentBedId: 3 });

    expect(screen.getByRole('button', { name: /Bed G2/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: /Bed G1/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: /Bed G3/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(screen.getByRole('button', { name: /Bed G3/ })).toHaveAccessibleName(
      /Current bed/,
    );
  });

  it('a bed that turns from available to occupied is updated in place and keeps its element, focus and pressed state', async () => {
    const { rerenderBeds } = renderGrid({ selectedBedId: 1 });
    await userEvent.tab();
    const before = screen.getByRole('button', { name: /Bed G1/ });
    expect(before).toHaveFocus();

    rerenderBeds([
      occupiedBed(1, bedPatient('P1', { identifier: 'NEW100' })),
      ...roomBeds().slice(1),
    ]);

    const after = screen.getByRole('button', { name: /Bed G1/ });
    expect(after).toBe(before);
    expect(after).toHaveFocus();
    expect(after).toHaveTextContent('NEW100');
    expect(after).toHaveAttribute('aria-pressed', 'true');
  });

  it('arrow keys, Home and End move focus between beds without a grid role and without taking beds out of the Tab order', async () => {
    renderGrid({
      beds: [
        availableBed(1, { rowNumber: 1, columnNumber: 1 }),
        availableBed(2, { rowNumber: 1, columnNumber: 2 }),
        availableBed(3, { rowNumber: 2, columnNumber: 1 }),
      ],
    });
    const focused = () => document.activeElement?.getAttribute('data-bed-id');

    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    expect(focused()).toBe('3');
    await userEvent.keyboard('{ArrowUp}{End}');
    expect(focused()).toBe('2');
    await userEvent.keyboard('{ArrowLeft}');
    expect(focused()).toBe('1');
    await userEvent.keyboard('{ArrowRight}');
    expect(focused()).toBe('2');
    await userEvent.keyboard('{ArrowRight}');
    expect(focused()).toBe('2');
    await userEvent.keyboard('{Home}');
    expect(focused()).toBe('1');

    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    screen
      .getAllByRole('button')
      .forEach((button) => expect(button).not.toHaveAttribute('tabindex'));
  });

  it('an arrow key pressed while no bed has focus moves nothing', () => {
    renderGrid();
    const group = screen.getByRole('toolbar');

    const notPrevented = fireEvent.keyDown(group, { key: 'ArrowRight' });

    expect(notPrevented).toBe(true);
    expect(group.contains(document.activeElement)).toBe(false);
  });
});
