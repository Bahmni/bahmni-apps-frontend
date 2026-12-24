import { render, screen } from '@testing-library/react';
import { WardTotals } from '../WardTotals';

describe('WardTotals', () => {
  it('BM-WARD-05, FR-WARD-028: shows the total, available (total minus occupied) and occupied counts as separate texts in a group named "Ward totals"', () => {
    render(<WardTotals detail={{ totalBeds: 12, occupiedBeds: 3 }} />);

    const totals = screen.getByRole('group', { name: 'Ward totals' });
    expect(totals).toBe(screen.getByTestId('ward-totals-test-id'));
    expect(totals).toHaveTextContent(/Total Beds\s+12/);
    expect(totals).toHaveTextContent(/9\s+Available/);
    expect(totals).toHaveTextContent(/3\s+Occupied/);
    expect(screen.getByText('9')).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();
  });

  it('BM-WARD-07: an empty ward shows zeros', () => {
    render(<WardTotals detail={{ totalBeds: 0, occupiedBeds: 0 }} />);

    expect(
      screen.getByRole('group', { name: 'Ward totals' }),
    ).toHaveTextContent(/Total Beds\s+0\s*0\s+Available\s*0\s+Occupied/);
  });

  it('a full ward has no available beds', () => {
    render(<WardTotals detail={{ totalBeds: 4, occupiedBeds: 4 }} />);

    expect(
      screen.getByRole('group', { name: 'Ward totals' }),
    ).toHaveTextContent(/0\s+Available/);
  });
});
