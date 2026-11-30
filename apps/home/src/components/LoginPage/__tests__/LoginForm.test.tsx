import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginForm, type LoginFormProps } from '../LoginForm';

const renderForm = (props: Partial<LoginFormProps> = {}) => {
  const onSubmit = jest.fn();
  const view = render(
    <LoginForm
      onSubmit={onSubmit}
      error={null}
      timeZoneMismatch={null}
      {...props}
    />,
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
    it('explains the failure once as red text and marks both fields invalid', () => {
      renderForm({ error: 'invalidCredentials' });

      expect(screen.getAllByText('Invalid username or password')).toHaveLength(
        1,
      );
      expect(screen.getByText('Invalid username or password')).toHaveAttribute(
        'id',
        expect.stringContaining('login-password'),
      );
      expect(
        screen.queryByTestId('login-error-notification'),
      ).not.toBeInTheDocument();
      expect(usernameField()).toHaveAttribute('aria-invalid', 'true');
      expect(passwordField()).toHaveAttribute('aria-invalid', 'true');
    });

    it('clears only the edited field marker', async () => {
      renderForm({ error: 'invalidCredentials' });
      const user = userEvent.setup();

      await user.type(passwordField(), 'x');

      expect(passwordField()).not.toHaveAttribute('aria-invalid', 'true');
      expect(usernameField()).toHaveAttribute('aria-invalid', 'true');
    });

    it('marks the fields invalid again once the credentials are resubmitted and rejected again', async () => {
      renderForm({ error: 'invalidCredentials' });
      const user = userEvent.setup();
      await user.type(usernameField(), 'superman');
      await user.type(passwordField(), 'wrong');
      expect(usernameField()).not.toHaveAttribute('aria-invalid', 'true');

      // The page keeps passing the same error until the new answer arrives, so
      // a resubmit has to put the fields back to their rejected state.
      await user.click(submit());

      expect(usernameField()).toHaveAttribute('aria-invalid', 'true');
      expect(passwordField()).toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('other errors', () => {
    it('shows plain red text without marking the fields invalid', () => {
      renderForm({ error: 'generic' });

      expect(screen.getByTestId('login-error-message')).toHaveTextContent(
        'Unable to log in. Please try again.',
      );
      expect(
        screen.queryByTestId('login-error-notification'),
      ).not.toBeInTheDocument();
      expect(usernameField()).not.toHaveAttribute('aria-invalid', 'true');
      expect(passwordField()).not.toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('time zone warning', () => {
    it('shows the legacy warning text with both times', () => {
      renderForm({
        timeZoneMismatch: {
          serverTime: '06/15/26 03:30:00 PM IST',
          browserTime: '6/15/2026, 10:00:00 AM Coordinated Universal Time',
        },
      });

      expect(
        screen.getByText(
          "The server timezone (06/15/26 03:30:00 PM IST) is different from your browser's time/timezone (6/15/2026, 10:00:00 AM Coordinated Universal Time). This can cause some data or reports to appear incorrect. Please contact the administrator for further assistance.",
        ),
      ).toBeInTheDocument();
    });

    it('shows nothing when the clocks agree', () => {
      renderForm({ timeZoneMismatch: null });

      expect(screen.queryByTestId('login-timezone-warning')).toBeNull();
    });
  });
});
