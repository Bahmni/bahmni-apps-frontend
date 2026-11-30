import { fireEvent, render, screen } from '@testing-library/react';
import { PasswordInput } from '../index';

const renderInput = (props = {}) =>
  render(
    <PasswordInput
      id="password"
      labelText="Password"
      showPasswordLabel="Show password"
      hidePasswordLabel="Hide password"
      {...props}
    />,
  );

describe('PasswordInput', () => {
  it('renders a labelled password field', () => {
    renderInput();

    const input = screen.getByLabelText('Password');
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute('type', 'password');
  });

  it('reveals and hides the password with the visibility toggle', () => {
    renderInput({ defaultValue: 'secret' });
    const input = screen.getByLabelText('Password');

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('applies testId as data-testid', () => {
    renderInput({ testId: 'password-input' });

    expect(screen.getByTestId('password-input')).toBeInTheDocument();
  });

  it('falls back to data-testid when testId is not given', () => {
    renderInput({ 'data-testid': 'fallback-id' });

    expect(screen.getByTestId('fallback-id')).toBeInTheDocument();
  });

  it('shows the invalid text when invalid', () => {
    renderInput({ invalid: true, invalidText: 'Password is required' });

    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });
});
