import { render, screen, within } from '@testing-library/react';
import { Legend } from '../Legend';

const items = () =>
  within(screen.getByRole('list'))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

const swatchOf = (index: number) =>
  screen
    .getAllByRole('listitem')
    [index].querySelector('[aria-hidden="true"]') as HTMLElement;

describe('Legend', () => {
  it('is a named list with one captioned entry per item, in order', () => {
    render(
      <Legend
        ariaLabel="Legend"
        testId="legend-test-id"
        items={[
          { id: 'a', label: 'Available', variant: 'outlined' },
          { id: 'b', label: 'Occupied', variant: 'filled' },
          { id: 'c', label: 'Selected', variant: 'emphasized' },
          { id: 'd', label: 'Current', variant: 'dashed' },
        ]}
      />,
    );

    expect(screen.getByRole('list', { name: 'Legend' })).toBe(
      screen.getByTestId('legend-test-id'),
    );
    expect(items()).toEqual(['Available', 'Occupied', 'Selected', 'Current']);
  });

  it('has no entries for an empty list of items', () => {
    render(<Legend ariaLabel="Legend" items={[]} />);

    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('hides every swatch from assistive technology and gives a colour swatch the sanitised colour, nothing for an unsafe one', () => {
    render(
      <Legend
        ariaLabel="Legend"
        items={[
          { id: 'a', label: 'Available', variant: 'outlined', color: 'red' },
          { id: 'b', label: 'Lost', variant: 'color', color: '#ff0000' },
          {
            id: 'c',
            label: 'Unsafe',
            variant: 'color',
            color: 'red;background:url(x)',
          },
        ]}
      />,
    );

    expect([0, 1, 2].every((index) => swatchOf(index) !== null)).toBe(true);
    expect(swatchOf(0).style.getPropertyValue('--legend-swatch-color')).toBe(
      '',
    );
    expect(swatchOf(1).style.getPropertyValue('--legend-swatch-color')).toBe(
      '#ff0000',
    );
    expect(swatchOf(2).style.getPropertyValue('--legend-swatch-color')).toBe(
      '',
    );
  });
});
