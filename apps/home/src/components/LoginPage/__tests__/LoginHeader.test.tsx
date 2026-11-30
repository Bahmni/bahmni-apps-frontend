import { render, screen } from '@testing-library/react';
import { LoginHeader } from '../LoginHeader';

describe('LoginHeader', () => {
  it('shows the given logo with alt text', () => {
    render(<LoginHeader logoUrl="/some/logo.png" />);

    const logo = screen.getByRole('img', { name: 'Logo' });
    expect(logo).toHaveAttribute('src', '/some/logo.png');
  });

  it('shows the product tagline', () => {
    render(<LoginHeader logoUrl="/some/logo.png" />);

    expect(screen.getByText('Electronic medical records')).toBeInTheDocument();
  });

  it('is exposed as the banner landmark', () => {
    render(<LoginHeader logoUrl="/some/logo.png" />);

    expect(screen.getByRole('banner')).toBeInTheDocument();
  });
});
