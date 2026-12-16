import { changeAppLanguage } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render as renderInDom,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { queryClientConfig } from '../../../config/tanstackQuery';
import { LoginHeader } from '../LoginHeader';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  changeAppLanguage: jest.fn().mockResolvedValue(undefined),
}));

const LOCALES = [
  { code: 'en', nativeName: 'English' },
  { code: 'fr', nativeName: 'Français' },
];

const render = (ui: React.ReactElement) => {
  const queryClient = new QueryClient(queryClientConfig);
  return renderInDom(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
};

describe('LoginHeader', () => {
  it('shows the given logo with alt text', () => {
    render(<LoginHeader logoUrl="/some/logo.png" />);

    const logo = screen.getByRole('img', { name: 'Bahmni EMR logo' });
    expect(logo).toHaveAttribute('src', '/some/logo.png');
  });

  it('shows only the tagline when no logo is configured', () => {
    render(<LoginHeader />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('Electronic medical records')).toBeInTheDocument();
  });

  it('hides the logo and its divider when the image fails to load', () => {
    render(<LoginHeader logoUrl="/missing/logo.png" />);

    fireEvent.error(screen.getByRole('img', { name: 'Bahmni EMR logo' }));

    expect(
      screen.queryByRole('img', { name: 'Bahmni EMR logo' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Electronic medical records')).toBeInTheDocument();
  });

  it('tries a new logo url after an earlier one failed', () => {
    const { rerender } = render(<LoginHeader logoUrl="/missing/logo.png" />);
    fireEvent.error(screen.getByRole('img', { name: 'Bahmni EMR logo' }));

    rerender(<LoginHeader logoUrl="/other/logo.png" />);

    expect(
      screen.getByRole('img', { name: 'Bahmni EMR logo' }),
    ).toHaveAttribute('src', '/other/logo.png');
  });

  it('shows the product tagline', () => {
    render(<LoginHeader logoUrl="/some/logo.png" />);

    expect(screen.getByText('Electronic medical records')).toBeInTheDocument();
  });

  it('is exposed as the banner landmark', () => {
    render(<LoginHeader logoUrl="/some/logo.png" />);

    expect(screen.getByRole('banner')).toBeInTheDocument();
  });

  describe('language selector', () => {
    it('is offered next to the brand when locales are given', () => {
      render(<LoginHeader logoUrl="/some/logo.png" locales={LOCALES} />);

      expect(
        within(screen.getByRole('banner')).getByRole('combobox', {
          name: 'Language',
        }),
      ).toHaveTextContent('English');
    });

    it('is left out when there are no locales', () => {
      render(<LoginHeader logoUrl="/some/logo.png" />);

      expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    });

    it('switches the app language when another one is picked', async () => {
      const user = userEvent.setup();
      render(<LoginHeader locales={LOCALES} />);

      await user.click(screen.getByRole('combobox', { name: 'Language' }));
      await user.click(screen.getByRole('option', { name: 'Français' }));

      expect(changeAppLanguage).toHaveBeenCalledWith('fr');
    });
  });
});
