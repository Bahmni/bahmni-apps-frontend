import { changeAppLanguage } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  render as renderInDom,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from 'i18next';
import { axe, toHaveNoViolations } from 'jest-axe';
import { queryClientConfig } from '../../../config/tanstackQuery';
import { LanguageSelector } from '../LanguageSelector';

expect.extend(toHaveNoViolations);

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  changeAppLanguage: jest.fn(),
}));

const LOCALES = [
  { code: 'en', nativeName: 'English' },
  { code: 'fr', nativeName: 'Français' },
  { code: 'pt_BR', nativeName: 'Português (Brasil)' },
];

const render = (ui: React.ReactElement) =>
  renderInDom(
    <QueryClientProvider client={new QueryClient(queryClientConfig)}>
      {ui}
    </QueryClientProvider>,
  );

const dropdown = () => screen.getByRole('combobox', { name: 'Language' });

describe('LanguageSelector', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    // The real function would fetch translation files; this keeps its effect on
    // i18n.language, which the selector follows.
    (changeAppLanguage as jest.Mock).mockImplementation((code: string) =>
      i18n.changeLanguage(code),
    );
    await act(async () => {
      await i18n.changeLanguage('en');
    });
  });

  it('is named Language and shows the current language by its native name', () => {
    render(<LanguageSelector locales={LOCALES} />);

    expect(dropdown()).toHaveTextContent('English');
    expect(screen.getByText('Language')).toBeInTheDocument();
  });

  it('lists every locale by its native name', async () => {
    const user = userEvent.setup();
    render(<LanguageSelector locales={LOCALES} />);

    await user.click(dropdown());

    expect(
      screen.getAllByRole('option').map((option) => option.textContent),
    ).toEqual(['English', 'Français', 'Português (Brasil)']);
  });

  it('marks the language the app is in as selected', async () => {
    await act(async () => {
      await i18n.changeLanguage('fr');
    });
    const user = userEvent.setup();
    render(<LanguageSelector locales={LOCALES} />);

    expect(dropdown()).toHaveTextContent('Français');
    await user.click(dropdown());
    expect(screen.getByRole('option', { name: 'Français' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('follows the app language when it changes after mounting', async () => {
    render(<LanguageSelector locales={LOCALES} />);
    expect(dropdown()).toHaveTextContent('English');

    await act(async () => {
      await i18n.changeLanguage('fr');
    });

    expect(dropdown()).toHaveTextContent('Français');
  });

  it.each([
    ['en-US', 'English'],
    ['pt-BR', 'Português (Brasil)'],
  ])('matches the active language %s to an offered one', async (lng, name) => {
    await act(async () => {
      await i18n.changeLanguage(lng);
    });
    render(<LanguageSelector locales={LOCALES} />);

    expect(dropdown()).toHaveTextContent(name);
  });

  // pt is not pt_BR: only a regional variant of an offered language matches.
  it.each([['zh'], ['pt']])(
    'shows nothing selected when the active language %s is not offered',
    async (lng) => {
      await act(async () => {
        await i18n.changeLanguage(lng);
      });
      const user = userEvent.setup();
      render(<LanguageSelector locales={LOCALES} />);

      expect(dropdown()).not.toHaveTextContent('English');
      await user.click(dropdown());
      expect(screen.queryAllByRole('option', { selected: true })).toHaveLength(
        0,
      );
    },
  );

  it('switches the app language to the code of the picked entry and shows it as selected', async () => {
    const user = userEvent.setup();
    render(<LanguageSelector locales={LOCALES} />);

    await user.click(dropdown());
    await user.click(
      screen.getByRole('option', { name: 'Português (Brasil)' }),
    );

    expect(changeAppLanguage).toHaveBeenCalledTimes(1);
    expect(changeAppLanguage).toHaveBeenCalledWith('pt_BR');
    expect(i18n.language).toBe('pt_BR');
    await waitFor(() =>
      expect(dropdown()).toHaveTextContent('Português (Brasil)'),
    );
  });

  it('does nothing when the current language is picked again', async () => {
    const user = userEvent.setup();
    render(<LanguageSelector locales={LOCALES} />);

    await user.click(dropdown());
    await user.click(screen.getByRole('option', { name: 'English' }));

    expect(changeAppLanguage).not.toHaveBeenCalled();
  });

  it('is marked busy and ignores another pick while the switch is in flight', async () => {
    let finish: () => void = () => undefined;
    (changeAppLanguage as jest.Mock).mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const user = userEvent.setup();
    render(<LanguageSelector locales={LOCALES} />);

    await user.click(dropdown());
    await user.click(screen.getByRole('option', { name: 'Français' }));

    expect(screen.getByTestId('login-language-selector')).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(dropdown()).toBeEnabled();

    await user.click(dropdown());
    await user.click(
      screen.getByRole('option', { name: 'Português (Brasil)' }),
    );

    expect(changeAppLanguage).toHaveBeenCalledTimes(1);
    expect(changeAppLanguage).toHaveBeenCalledWith('fr');

    await act(async () => finish());
    await waitFor(() =>
      expect(screen.getByTestId('login-language-selector')).toHaveAttribute(
        'aria-busy',
        'false',
      ),
    );
  });

  it('keeps keyboard focus on the dropdown while the switch is in flight', async () => {
    (changeAppLanguage as jest.Mock).mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    render(<LanguageSelector locales={LOCALES} />);

    dropdown().focus();
    await user.keyboard('{Enter}');
    await user.keyboard('{ArrowDown}{Enter}');

    expect(changeAppLanguage).toHaveBeenCalledTimes(1);
    expect(dropdown()).toHaveFocus();
  });

  it('accepts a new pick after a switch fails', async () => {
    (changeAppLanguage as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    const user = userEvent.setup();
    render(<LanguageSelector locales={LOCALES} />);

    await user.click(dropdown());
    await user.click(screen.getByRole('option', { name: 'Français' }));
    await waitFor(() =>
      expect(screen.getByTestId('login-language-selector')).toHaveAttribute(
        'aria-busy',
        'false',
      ),
    );

    await user.click(dropdown());
    await user.click(
      screen.getByRole('option', { name: 'Português (Brasil)' }),
    );

    expect(changeAppLanguage).toHaveBeenCalledTimes(2);
    expect(changeAppLanguage).toHaveBeenLastCalledWith('pt_BR');
  });

  it('logs a failed switch and keeps the page in its language', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const error = new Error('boom');
    (changeAppLanguage as jest.Mock).mockRejectedValueOnce(error);
    const user = userEvent.setup();
    render(<LanguageSelector locales={LOCALES} />);

    await user.click(dropdown());
    await user.click(screen.getByRole('option', { name: 'Français' }));

    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(
        'Failed to switch the language:',
        error,
      ),
    );
    expect(i18n.language).toBe('en');
    warn.mockRestore();
  });

  it('works with the English-only fallback', () => {
    render(
      <LanguageSelector locales={[{ code: 'en', nativeName: 'English' }]} />,
    );

    expect(dropdown()).toHaveTextContent('English');
  });

  it.each([[undefined], [[]]])('renders nothing for locales %j', (locales) => {
    const { container } = render(<LanguageSelector locales={locales} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = render(<LanguageSelector locales={LOCALES} />);

    expect(await axe(container)).toHaveNoViolations();
  });
});
