import { changeAppLanguage } from '@bahmni/services';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from 'i18next';
import { axe, toHaveNoViolations } from 'jest-axe';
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

const dropdown = () => screen.getByRole('combobox', { name: 'Language' });

describe('LanguageSelector', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    (changeAppLanguage as jest.Mock).mockResolvedValue(undefined);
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

  it('shows nothing selected when the active language is not offered', async () => {
    await act(async () => {
      await i18n.changeLanguage('zh');
    });
    const user = userEvent.setup();
    render(<LanguageSelector locales={LOCALES} />);

    expect(dropdown()).not.toHaveTextContent('English');
    await user.click(dropdown());
    expect(screen.queryAllByRole('option', { selected: true })).toHaveLength(0);
  });

  it('switches the app language to the code of the picked entry', async () => {
    const user = userEvent.setup();
    render(<LanguageSelector locales={LOCALES} />);

    await user.click(dropdown());
    await user.click(
      screen.getByRole('option', { name: 'Português (Brasil)' }),
    );

    expect(changeAppLanguage).toHaveBeenCalledTimes(1);
    expect(changeAppLanguage).toHaveBeenCalledWith('pt_BR');
  });

  it('does nothing when the current language is picked again', async () => {
    const user = userEvent.setup();
    render(<LanguageSelector locales={LOCALES} />);

    await user.click(dropdown());
    await user.click(screen.getByRole('option', { name: 'English' }));

    expect(changeAppLanguage).not.toHaveBeenCalled();
  });

  it('is disabled while the switch is in flight', async () => {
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

    expect(dropdown()).toBeDisabled();

    await act(async () => finish());
    await waitFor(() => expect(dropdown()).toBeEnabled());
  });

  it('is usable again after a switch fails', async () => {
    (changeAppLanguage as jest.Mock).mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    render(<LanguageSelector locales={LOCALES} />);

    await user.click(dropdown());
    await user.click(screen.getByRole('option', { name: 'Français' }));

    await waitFor(() => expect(dropdown()).toBeEnabled());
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
