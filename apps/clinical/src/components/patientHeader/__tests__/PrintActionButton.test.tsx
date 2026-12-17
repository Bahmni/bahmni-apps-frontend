import { getFormattedPatientById, useTranslation } from '@bahmni/services';
import {
  fetchProgramDetailsForFields,
  useNotification,
  useUserPrivilege,
  type PrintOption,
} from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import PrintActionButton from '../PrintActionButton';
import '@testing-library/jest-dom';

const mockDocumentPrintButton = jest.fn();
const mockAddNotification = jest.fn();

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: jest.fn(),
  getFormattedPatientById: jest.fn(),
  hasPrivilege: jest.fn(
    (_privileges: unknown, required?: string[]) =>
      !required || required.includes('granted'),
  ),
}));
jest.mock('@bahmni/widgets', () => ({
  DocumentPrintButton: (props: unknown) => {
    mockDocumentPrintButton(props);
    return <div data-testid="document-print-button-mock" />;
  },
  fetchProgramDetailsForFields: jest.fn(),
  programsQueryKeys: (uuid: string) => ['programs', uuid],
  useNotification: jest.fn(),
  usePatientUUID: jest.fn(() => 'patient-uuid'),
  useUserPrivilege: jest.fn(),
}));
jest.mock('../../../providers/clinicalConfig', () => ({
  useClinicalConfig: () => ({ clinicalConfig: {} }),
}));

const opt = (
  templateId: string,
  condition?: string,
  privileges?: string[],
): PrintOption => ({
  templateId,
  translationKey: templateId,
  condition,
  privileges,
});

const UK = "program.attributes.PROGRAM_COUNTRY = 'UK'";
const US = "program.attributes.PROGRAM_COUNTRY = 'US'";

const renderButton = (
  printOptions: PrintOption[],
  url = '/?programUuid=prog-1',
) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[url]}>
        <PrintActionButton printOptions={printOptions} renderContext={{}} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const shownIds = () =>
  mockDocumentPrintButton.mock.calls
    .at(-1)?.[0]
    .printOptions.map((o: PrintOption) => o.templateId);

describe('PrintActionButton', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useTranslation as jest.Mock).mockReturnValue({ t: (k: string) => k });
    (useNotification as jest.Mock).mockReturnValue({
      addNotification: mockAddNotification,
    });
    (useUserPrivilege as jest.Mock).mockReturnValue({ userPrivileges: [] });
    (getFormattedPatientById as jest.Mock).mockResolvedValue({ id: 'p1' });
    (fetchProgramDetailsForFields as jest.Mock).mockResolvedValue({
      attributes: { PROGRAM_COUNTRY: 'UK' },
    });
  });

  it('shows options without a condition and does not fetch the program', () => {
    renderButton([opt('A')]);
    expect(shownIds()).toEqual(['A']);
    expect(fetchProgramDetailsForFields).not.toHaveBeenCalled();
  });

  it('hides options the user has no privilege for', () => {
    renderButton([
      opt('A', undefined, ['granted']),
      opt('B', undefined, ['no']),
    ]);
    expect(shownIds()).toEqual(['A']);
  });

  it('shows a skeleton while the program loads, then only matching options', async () => {
    renderButton([opt('UK_DOC', UK), opt('US_DOC', US), opt('ALL')]);
    expect(screen.getByTestId('print-options-skeleton')).toBeInTheDocument();
    await waitFor(() => expect(shownIds()).toEqual(['UK_DOC', 'ALL']));
    expect(
      screen.queryByTestId('print-options-skeleton'),
    ).not.toBeInTheDocument();
  });

  it('hides conditional options when there is no program', async () => {
    renderButton([opt('UK_DOC', UK), opt('ALL')], '/');
    await waitFor(() => expect(shownIds()).toEqual(['ALL']));
  });

  it('notifies once and hides an option with an invalid condition', async () => {
    renderButton([opt('BAD', '(('), opt('OK')]);
    await waitFor(() => expect(shownIds()).toEqual(['OK']));
    await waitFor(() =>
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          title: 'PRINT_OPTION_INVALID_CONDITION_TITLE',
        }),
      ),
    );
    expect(mockAddNotification).toHaveBeenCalledTimes(1);
  });
});
