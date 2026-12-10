import { render, screen } from '@testing-library/react';
import { LoginHelp } from '../LoginHelp';

const HELP_URL = 'https://help.example.org/guide';
const ADMIN_URL = 'mailto:admin@example.org';

describe('LoginHelp', () => {
  it('offers both links when both URLs are configured', () => {
    render(<LoginHelp helpLinkUrl={HELP_URL} adminLinkUrl={ADMIN_URL} />);

    expect(screen.getByTestId('login-help')).toHaveTextContent(
      'Need help logging in? View our Help Guide or contact your administrator.',
    );
    expect(screen.getByRole('link', { name: 'Help Guide' })).toHaveAttribute(
      'href',
      HELP_URL,
    );
    expect(
      screen.getByRole('link', { name: 'your administrator' }),
    ).toHaveAttribute('href', ADMIN_URL);
  });

  it('offers only the Help Guide when only its URL is configured', () => {
    render(<LoginHelp helpLinkUrl={HELP_URL} />);

    expect(screen.getByTestId('login-help')).toHaveTextContent(
      'Need help logging in? View our Help Guide.',
    );
    expect(screen.getByRole('link', { name: 'Help Guide' })).toHaveAttribute(
      'href',
      HELP_URL,
    );
    expect(
      screen.queryByRole('link', { name: 'your administrator' }),
    ).toBeNull();
  });

  it('offers only the administrator when only its URL is configured', () => {
    render(<LoginHelp adminLinkUrl={ADMIN_URL} />);

    expect(screen.getByTestId('login-help')).toHaveTextContent(
      'Need help logging in? Contact your administrator.',
    );
    expect(
      screen.getByRole('link', { name: 'your administrator' }),
    ).toHaveAttribute('href', ADMIN_URL);
    expect(screen.queryByRole('link', { name: 'Help Guide' })).toBeNull();
  });

  it('hides the help section entirely when neither URL is configured', () => {
    const { container } = render(<LoginHelp />);

    expect(container).toBeEmptyDOMElement();
  });

  it('opens the links safely in a new tab', () => {
    render(<LoginHelp helpLinkUrl={HELP_URL} adminLinkUrl={ADMIN_URL} />);

    screen.getAllByRole('link').forEach((link) => {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });
});
