import { render, screen } from '@testing-library/react';
import { LoginFooter } from '../LoginFooter';

describe('LoginFooter', () => {
  it('shows the product name and the authorized-staff notice', () => {
    render(<LoginFooter />);

    expect(screen.getByText('Bahmni EMR')).toBeInTheDocument();
    expect(
      screen.getByText('For authorized healthcare staff only.'),
    ).toBeInTheDocument();
  });

  it('is exposed as the contentinfo landmark', () => {
    render(<LoginFooter />);

    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });
});
