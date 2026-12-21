import { render, screen } from '@testing-library/react';
import { StatSummary } from '../StatSummary';

describe('StatSummary', () => {
  it('is a named group with the headline as word then number and each stat as number then word, as separate texts', () => {
    render(
      <StatSummary
        ariaLabel="Ward totals"
        headline={{ label: 'Total Beds', value: 12 }}
        stats={[
          { value: 9, label: 'Available' },
          { value: 3, label: 'Occupied' },
        ]}
        testId="summary-test-id"
      />,
    );

    const summary = screen.getByRole('group', { name: 'Ward totals' });
    expect(summary).toBe(screen.getByTestId('summary-test-id'));
    expect(summary).toHaveTextContent(/Total Beds\s+12/);
    expect(summary).toHaveTextContent(/9\s+Available/);
    expect(summary).toHaveTextContent(/3\s+Occupied/);
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();
  });

  it('shows only the headline when there are no further stats', () => {
    render(
      <StatSummary
        ariaLabel="Totals"
        headline={{ label: 'Total', value: 0 }}
        stats={[]}
      />,
    );

    expect(screen.getByRole('group', { name: 'Totals' })).toHaveTextContent(
      /^Total\s+0$/,
    );
  });
});
