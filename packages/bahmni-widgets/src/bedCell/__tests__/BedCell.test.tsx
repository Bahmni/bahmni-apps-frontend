import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  availableBed,
  occupiedBed,
  bedPatient,
  viewOf,
} from '../../bedLayout/__tests__/__mocks__/bedLayoutMocks';
import type { BedLayoutItem } from '../../bedLayout/models';
import { BedCell } from '../BedCell';
import type { BedCellView } from '../models';

const renderCell = (
  bed: BedLayoutItem = availableBed(1),
  flags: {
    isSelected?: boolean;
    isCurrent?: boolean;
    view?: Partial<BedCellView>;
    onSelect?: jest.Mock;
  } = {},
) =>
  render(
    <BedCell
      bed={bed}
      view={viewOf(bed, flags.isCurrent, flags.view)}
      isSelected={flags.isSelected ?? false}
      isCurrent={flags.isCurrent ?? false}
      onSelect={flags.onSelect ?? jest.fn()}
    />,
  );

const colorOf = () =>
  screen
    .getByRole('button')
    .parentElement?.style.getPropertyValue('--bed-tag-color');

describe('BedCell', () => {
  it('an available bed shows number, status text and bed icon with its data attribute and test id, and no tag styling', () => {
    renderCell(availableBed(1));
    const free = screen.getByRole('button', { name: 'Bed G1, available' });

    expect(free).toHaveTextContent('G1');
    expect(free).toHaveTextContent('Available');
    expect(free).toHaveAttribute('data-bed-id', '1');
    expect(free).toHaveAttribute('data-testid', 'bed-1-test-id');
    expect(free.querySelector('svg[data-icon="bed"]')).not.toBeNull();
    expect(free.parentElement).toHaveClass('available');
    expect(free.parentElement).not.toHaveClass(
      'taggedFill',
      'occupied',
      'selected',
      'current',
    );
    expect(screen.queryByTestId('bed-1-tag-marker-test-id')).toBeNull();
    expect(colorOf()).toBe('');
  });

  it('an occupied bed shows its identifier with the user icon and the occupied look', () => {
    renderCell(occupiedBed(2, bedPatient('P2', { identifier: 'ABC200002' })));
    const taken = screen.getByRole('button', { name: /occupied/ });

    expect(taken).toHaveTextContent('ABC200002');
    expect(taken.querySelector('svg[data-icon="user"]')).not.toBeNull();
    expect(taken.parentElement).toHaveClass('occupied');
    expect(taken.parentElement).not.toHaveClass('available');
  });

  it('more than one occupant adds the warning glyph', () => {
    renderCell(occupiedBed(5, bedPatient('P5'), { occupantCount: 2 }));
    expect(
      screen
        .getByRole('button')
        .querySelector('svg[data-icon="triangle-exclamation"]'),
    ).not.toBeNull();
  });

  it('the button title equals its accessible name', () => {
    renderCell(occupiedBed(2, bedPatient('P2', { identifier: 'ABC200002' })));
    const button = screen.getByRole('button');
    expect(button.getAttribute('title')).toBe(
      button.getAttribute('aria-label'),
    );
  });

  it('the selected bed is pressed and marked current for assistive technology, and a selected current bed draws the ring only', () => {
    const { unmount } = renderCell(availableBed(1));
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-current');
    unmount();

    renderCell(availableBed(1), { isSelected: true, isCurrent: true });
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveAttribute('aria-current', 'true');
    expect(button.parentElement).toHaveClass('selected');
    expect(button.parentElement).not.toHaveClass('current');
  });

  it('a click reports the bed', async () => {
    const onSelect = jest.fn();
    const bed = availableBed(3);
    renderCell(bed, { onSelect });

    await userEvent.click(screen.getByRole('button'));

    expect(onSelect).toHaveBeenCalledWith(bed);
  });

  it('a tagged available bed takes the tag colour as a custom property with the tone class', () => {
    renderCell(availableBed(1), {
      view: { tagColor: '#ff0000', hasTagFill: true, tone: 'dark' },
    });
    expect(colorOf()).toBe('#ff0000');
    expect(screen.getByRole('button').parentElement).toHaveClass(
      'taggedFill',
      'toneDark',
    );
  });

  it('a light tone gives the light text class', () => {
    renderCell(availableBed(1), {
      view: { tagColor: '#003366', hasTagFill: true, tone: 'light' },
    });
    expect(screen.getByRole('button').parentElement).toHaveClass('toneLight');
  });

  it('a tagged occupied bed keeps its occupied look and shows the tag colour as a marker', () => {
    renderCell(occupiedBed(2, bedPatient('P2', { identifier: 'ABC200002' })), {
      view: { tagColor: '#D3D3D3', hasTagFill: false },
    });
    const button = screen.getByRole('button');

    expect(button.parentElement).toHaveClass('occupied');
    expect(button.parentElement).not.toHaveClass('taggedFill');
    expect(screen.getByTestId('bed-2-tag-marker-test-id')).toBeInTheDocument();
    expect(colorOf()).toBe('#D3D3D3');
  });
});
