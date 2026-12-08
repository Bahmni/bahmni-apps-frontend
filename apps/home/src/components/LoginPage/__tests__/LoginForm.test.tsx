import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginForm, type LoginFormProps } from '../LoginForm';

const renderForm = (props: Partial<LoginFormProps> = {}) => {
  const onSubmit = jest.fn();
  const view = render(
    <LoginForm onSubmit={onSubmit} error={null} {...props} />,
  );
  return { onSubmit, ...view };
};

const usernameField = () => screen.getByLabelText(/^Username/);
const passwordField = () => screen.getByLabelText(/^Password/);
const submit = () => screen.getByRole('button', { name: 'Login' });

describe('LoginForm', () => {
  it('shows the heading and subtitle', () => {
    renderForm();

    expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();
    expect(
      screen.getByText('Enter your credentials to access your workspace.'),
    ).toBeInTheDocument();
  });

  it('focuses the username field and sets browser autofill hints', () => {
    renderForm();

    expect(usernameField()).toHaveFocus();
    expect(usernameField()).toHaveAttribute('autocomplete', 'username');
    expect(passwordField()).toHaveAttribute('autocomplete', 'current-password');
  });

  it('shows the privacy notice', () => {
    renderForm();

    expect(
      screen.getByText(
        'Protect patient privacy. Log out when you leave your workspace.',
      ),
    ).toBeInTheDocument();
  });

  it('toggles password visibility with translated labels', async () => {
    renderForm();
    const user = userEvent.setup();

    expect(passwordField()).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordField()).toHaveAttribute('type', 'text');
    expect(
      screen.getByRole('button', { name: 'Hide password' }),
    ).toBeInTheDocument();
  });

  describe('submitting', () => {
    it('submits the entered credentials', async () => {
      const { onSubmit } = renderForm();
      const user = userEvent.setup();

      await user.type(usernameField(), 'superman');
      await user.type(passwordField(), 'Admin123');
      await user.click(submit());

      expect(onSubmit).toHaveBeenCalledWith({
        username: 'superman',
        password: 'Admin123',
      });
    });

    it('submits with the Enter key', async () => {
      const { onSubmit } = renderForm();
      const user = userEvent.setup();

      await user.type(usernameField(), 'superman');
      await user.type(passwordField(), 'Admin123{Enter}');

      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it('trims the username but sends the password untouched', async () => {
      const { onSubmit } = renderForm();
      const user = userEvent.setup();

      await user.type(usernameField(), '  superman ');
      await user.type(passwordField(), ' pass word ');
      await user.click(submit());

      expect(onSubmit).toHaveBeenCalledWith({
        username: 'superman',
        password: ' pass word ',
      });
    });

    it('sends short credentials: only presence is validated', async () => {
      const { onSubmit } = renderForm();
      const user = userEvent.setup();

      await user.type(usernameField(), 'a');
      await user.type(passwordField(), 'b');
      await user.click(submit());

      expect(onSubmit).toHaveBeenCalledWith({ username: 'a', password: 'b' });
    });
  });

  describe('required validation', () => {
    it('shows both required messages and does not submit when empty', async () => {
      const { onSubmit } = renderForm();
      const user = userEvent.setup();

      await user.click(submit());

      expect(screen.getByText('Username is required')).toBeInTheDocument();
      expect(screen.getByText('Password is required')).toBeInTheDocument();
      expect(usernameField()).toHaveAttribute('aria-invalid', 'true');
      expect(passwordField()).toHaveAttribute('aria-invalid', 'true');
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('treats a whitespace-only username as missing', async () => {
      const { onSubmit } = renderForm();
      const user = userEvent.setup();

      await user.type(usernameField(), '   ');
      await user.type(passwordField(), 'Admin123');
      await user.click(submit());

      expect(screen.getByText('Username is required')).toBeInTheDocument();
      expect(screen.queryByText('Password is required')).toBeNull();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('clears a required message when the field is edited', async () => {
      renderForm();
      const user = userEvent.setup();

      await user.click(submit());
      await user.type(usernameField(), 's');

      expect(screen.queryByText('Username is required')).toBeNull();
      expect(screen.getByText('Password is required')).toBeInTheDocument();
    });
  });

  describe('invalid credentials', () => {
    // The server never says which of the two was wrong, so the form says so
    // once and highlights neither field.
    it('shows one alert message and does not mark either field invalid', () => {
      renderForm({ error: 'invalidCredentials' });

      expect(screen.getAllByText('Invalid username or password')).toHaveLength(
        1,
      );
      expect(screen.getByTestId('login-error-message')).toHaveAttribute(
        'role',
        'alert',
      );
      expect(usernameField()).not.toHaveAttribute('aria-invalid', 'true');
      expect(passwordField()).not.toHaveAttribute('aria-invalid', 'true');
    });

    it('keeps the field-level required messages when a field is also empty', async () => {
      renderForm({ error: 'invalidCredentials' });
      const user = userEvent.setup();

      await user.click(submit());

      expect(screen.getByText('Username is required')).toBeInTheDocument();
      expect(screen.getByText('Password is required')).toBeInTheDocument();
      expect(usernameField()).toHaveAttribute('aria-invalid', 'true');
      expect(passwordField()).toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('error message placement', () => {
    it('shows the message between the password field and the button', () => {
      renderForm({ error: 'invalidCredentials' });

      const message = screen.getByTestId('login-error-message');
      expect(
        passwordField().compareDocumentPosition(message) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        message.compareDocumentPosition(submit()) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it('hides the failed-login message while a required message is shown', async () => {
      renderForm({ error: 'invalidCredentials' });
      const user = userEvent.setup();

      await user.click(submit());

      expect(screen.getByText('Username is required')).toBeInTheDocument();
      expect(screen.queryByTestId('login-error-message')).toBeNull();
    });
  });

  describe('error message association', () => {
    it.each(['invalidCredentials', 'generic'] as const)(
      'describes both fields by the message when the error is %s',
      (error) => {
        renderForm({ error });

        const messageId = screen.getByTestId('login-error-message').id;
        expect(messageId).not.toBe('');
        expect(usernameField()).toHaveAccessibleDescription(
          screen.getByTestId('login-error-message').textContent ?? '',
        );
        expect(usernameField()).toHaveAttribute('aria-describedby', messageId);
        expect(passwordField()).toHaveAttribute('aria-describedby', messageId);
      },
    );

    it('does not point the fields at a message that is not shown', async () => {
      renderForm({ error: 'invalidCredentials' });
      const user = userEvent.setup();

      await user.click(submit());

      expect(usernameField()).not.toHaveAttribute(
        'aria-describedby',
        'login-error-message',
      );
      expect(passwordField()).not.toHaveAttribute(
        'aria-describedby',
        'login-error-message',
      );
    });
  });

  describe('focus after a failed login', () => {
    it.each(['invalidCredentials', 'generic'] as const)(
      'moves focus to the username field when the error is %s',
      (error) => {
        const { rerender } = render(
          <LoginForm onSubmit={jest.fn()} error={null} />,
        );
        passwordField().focus();

        rerender(<LoginForm onSubmit={jest.fn()} error={error} />);

        expect(usernameField()).toHaveFocus();
      },
    );

    it('moves focus again when the same error repeats on a new failed attempt', () => {
      const { rerender } = render(
        <LoginForm
          onSubmit={jest.fn()}
          error="invalidCredentials"
          failedAttempts={1}
        />,
      );
      passwordField().focus();

      rerender(
        <LoginForm
          onSubmit={jest.fn()}
          error="invalidCredentials"
          failedAttempts={2}
        />,
      );

      expect(usernameField()).toHaveFocus();
    });

    it('does not steal focus while there is no error', () => {
      const { rerender } = render(
        <LoginForm onSubmit={jest.fn()} error={null} />,
      );
      passwordField().focus();

      rerender(<LoginForm onSubmit={jest.fn()} error={null} />);

      expect(passwordField()).toHaveFocus();
    });
  });

  describe('other errors', () => {
    it('shows plain red text without marking the fields invalid', () => {
      renderForm({ error: 'generic' });

      expect(screen.getByTestId('login-error-message')).toHaveTextContent(
        'Unable to log in. Please try again.',
      );
      expect(usernameField()).not.toHaveAttribute('aria-invalid', 'true');
      expect(passwordField()).not.toHaveAttribute('aria-invalid', 'true');
    });
  });
});
