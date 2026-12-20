import { renderAsHtml } from '@bahmni/services';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DocumentPrintButton } from '../DocumentPrintButton';
import { printViaIframe } from '../printViaIframe';

// Unlike DocumentPrintButton.test.tsx, @bahmni/design-system is NOT mocked here,
// so the real Carbon MenuButton is exercised.
jest.mock('@bahmni/services', () => ({
  renderAsHtml: jest.fn().mockResolvedValue('<html/>'),
  getUserPreferredLocale: jest.fn().mockReturnValue('en'),
  notificationService: { showError: jest.fn() },
  useTranslation: () => ({
    t: (key: string, options?: { documentName?: string }) =>
      options?.documentName ? `Print ${options.documentName}` : key,
  }),
  translate: (key: string) => key,
  getValidationMessage: jest.fn(),
  getUserLoginLocation: jest.fn(() => {
    throw new Error('no login location cookie');
  }),
}));

jest.mock('../../activePractitioner', () => ({
  useActivePractitioner: jest.fn(() => ({ practitioner: null })),
}));

jest.mock('../printViaIframe', () => ({
  printViaIframe: jest.fn().mockResolvedValue(undefined),
}));

const options = [
  { translationKey: 'PRINT_A', templateId: 'a' },
  { translationKey: 'PRINT_B', templateId: 'b' },
  { translationKey: 'PRINT_C', templateId: 'c' },
];

describe('DocumentPrintButton with the real MenuButton', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders a single Print menu button instead of printing directly', () => {
    render(<DocumentPrintButton printOptions={options} renderContext={{}} />);

    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'PRINT' })).toBeInTheDocument();
    expect(renderAsHtml).not.toHaveBeenCalled();
  });

  it('lists every option in order and prints the selected one', async () => {
    render(<DocumentPrintButton printOptions={options} renderContext={{}} />);

    await userEvent.click(screen.getByRole('button', { name: 'PRINT' }));

    const items = screen
      .getAllByRole('menuitem', { hidden: true })
      .map((i) => i.textContent);
    expect(items).toEqual(['PRINT_A', 'PRINT_B', 'PRINT_C']);

    await userEvent.click(screen.getByText('PRINT_C'));
    await waitFor(() =>
      expect(renderAsHtml).toHaveBeenCalledWith(
        expect.objectContaining({ templateId: 'c' }),
      ),
    );
    expect(printViaIframe).toHaveBeenCalledTimes(1);
  });

  it('shows "Print <document name>" as a direct button for a single option', async () => {
    render(
      <DocumentPrintButton
        printOptions={options.slice(0, 1)}
        renderContext={{}}
      />,
    );

    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Print PRINT_A' }),
    );
    await waitFor(() =>
      expect(renderAsHtml).toHaveBeenCalledWith(
        expect.objectContaining({ templateId: 'a' }),
      ),
    );
  });

  it('exposes the full "Print <document name>" text on hover for a single option', () => {
    render(
      <DocumentPrintButton
        printOptions={options.slice(0, 1)}
        renderContext={{}}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Print PRINT_A' }),
    ).toHaveAttribute('title', 'Print PRINT_A');
  });

  it('disables the menu button when disabled', async () => {
    render(
      <DocumentPrintButton
        printOptions={options}
        renderContext={{}}
        disabled
      />,
    );

    const trigger = screen.getByRole('button', { name: 'PRINT' });
    expect(trigger).toBeDisabled();

    await userEvent.click(trigger);
    expect(screen.queryAllByRole('menuitem', { hidden: true })).toHaveLength(0);
    expect(renderAsHtml).not.toHaveBeenCalled();
  });

  it('is fully operable with the keyboard alone: tab to the control, open the menu, navigate, and select', async () => {
    render(<DocumentPrintButton printOptions={options} renderContext={{}} />);

    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'PRINT_A' })).toHaveFocus();

    await userEvent.tab();
    const trigger = screen.getByRole('button', { name: /additional actions/i });
    expect(trigger).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    await screen.findAllByRole('menuitem', { hidden: true });

    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(renderAsHtml).toHaveBeenCalled());
  });

  it('triggers the matching option directly when its shortcut key is pressed', async () => {
    const shortcutOptions = options.map((option) => ({
      ...option,
      shortcutKey: option.templateId,
    }));

    render(
      <DocumentPrintButton printOptions={shortcutOptions} renderContext={{}} />,
    );

    await userEvent.keyboard('b');

    await waitFor(() =>
      expect(renderAsHtml).toHaveBeenCalledWith(
        expect.objectContaining({ templateId: 'b' }),
      ),
    );
  });
});
