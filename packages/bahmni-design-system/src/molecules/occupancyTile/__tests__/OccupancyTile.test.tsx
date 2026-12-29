import { render, screen } from '@testing-library/react';
import { OccupancyTile } from '../OccupancyTile';

const STATS = [
  { value: 4, label: 'Available' },
  { value: 1, label: 'Occupied' },
];

describe('OccupancyTile', () => {
  it('shows the title, the subtitle and every stat as a number followed by its word', () => {
    render(<OccupancyTile title="Room-1" subtitle="5 beds" stats={STATS} />);

    expect(screen.getByText('Room-1')).toBeInTheDocument();
    expect(screen.getByText('5 beds')).toBeInTheDocument();
    expect(screen.getByText('Available').parentElement).toHaveTextContent(
      /4\s+Available\s·\s1\s+Occupied/,
    );
  });

  it('shows a decorative meter of value out of max when one is given', () => {
    render(
      <OccupancyTile
        title="Room-1"
        stats={STATS}
        meter={{ value: 1, max: 5, label: 'Room-1' }}
      />,
    );

    const meter = screen.getByRole('progressbar', { hidden: true });
    expect(meter).toHaveAttribute('aria-valuenow', '1');
    expect(meter).toHaveAttribute('aria-valuemax', '5');
    expect(meter.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('shows no meter and no subtitle when none are given', () => {
    render(<OccupancyTile title="Room-Empty" stats={STATS} />);

    expect(
      screen.queryByRole('progressbar', { hidden: true }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('5 beds')).not.toBeInTheDocument();
  });
});
