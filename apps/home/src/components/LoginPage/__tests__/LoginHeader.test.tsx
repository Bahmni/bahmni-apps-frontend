import { fireEvent, render, screen } from '@testing-library/react';
import { LoginHeader } from '../LoginHeader';

describe('LoginHeader', () => {
  it('shows the given logo with alt text', () => {
    render(<LoginHeader logoUrl="/some/logo.png" />);

    const logo = screen.getByRole('img', { name: 'Logo' });
    expect(logo).toHaveAttribute('src', '/some/logo.png');
  });

  it('hides the logo and its divider when the image fails to load', () => {
    render(<LoginHeader logoUrl="/missing/logo.png" />);

    fireEvent.error(screen.getByRole('img', { name: 'Logo' }));

    expect(screen.queryByRole('img', { name: 'Logo' })).not.toBeInTheDocument();
    expect(screen.getByText('Electronic medical records')).toBeInTheDocument();
  });

  it('tries a new logo url after an earlier one failed', () => {
    const { rerender } = render(<LoginHeader logoUrl="/missing/logo.png" />);
    fireEvent.error(screen.getByRole('img', { name: 'Logo' }));

    rerender(<LoginHeader logoUrl="/other/logo.png" />);

    expect(screen.getByRole('img', { name: 'Logo' })).toHaveAttribute(
      'src',
      '/other/logo.png',
    );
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
