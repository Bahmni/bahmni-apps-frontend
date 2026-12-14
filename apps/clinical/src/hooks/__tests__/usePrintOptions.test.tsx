import type { PrintOption } from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { useClinicalAppData } from '../useClinicalAppData';
import { usePrintOptions } from '../usePrintOptions';

const mockAddNotification = jest.fn();
jest.mock('@bahmni/widgets', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
}));
jest.mock('@bahmni/services', () => ({
  hasPrivilege: jest.fn(() => true),
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('../useClinicalAppData', () => ({ useClinicalAppData: jest.fn() }));
const mockUseClinicalAppData = useClinicalAppData as jest.Mock;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

const opt = (templateId: string, condition?: string): PrintOption => ({
  templateId,
  translationKey: templateId,
  condition,
});

const base = {
  userPrivileges: [],
  patient: { id: 'p1' },
  patientUUID: 'p1',
};

describe('usePrintOptions', () => {
  beforeEach(() => {
    mockAddNotification.mockClear();
    mockUseClinicalAppData.mockReturnValue({
      program: { uuid: 'prog1', attributes: { PROGRAM_COUNTRY: 'UK' } },
      isProgramLoading: false,
      activeEpisodeId: 'eoc1',
    });
  });

  it('returns options without conditions straight away', () => {
    const { result } = renderHook(
      () => usePrintOptions({ ...base, printOptions: [opt('A')] }),
      { wrapper },
    );
    expect(result.current.printOptions.map((o) => o.templateId)).toEqual(['A']);
    expect(result.current.isLoading).toBe(false);
  });

  it('lists only documents whose condition matches the destination country', async () => {
    const { result } = renderHook(
      () =>
        usePrintOptions({
          ...base,
          printOptions: [
            opt('UK_DOC', "program.attributes.PROGRAM_COUNTRY = 'UK'"),
            opt('US_DOC', "program.attributes.PROGRAM_COUNTRY = 'US'"),
            opt('ALL'),
          ],
        }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.printOptions.map((o) => o.templateId)).toEqual([
      'UK_DOC',
      'ALL',
    ]);
  });

  it('shows an error notification once for an invalid condition and hides that option', async () => {
    const options = [opt('BAD', '(('), opt('OK')];
    const { result, rerender } = renderHook(
      () => usePrintOptions({ ...base, printOptions: options }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.printOptions.map((o) => o.templateId)).toEqual([
      'OK',
    ]);
    await waitFor(() => expect(mockAddNotification).toHaveBeenCalledTimes(1));
    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'error',
        title: 'PRINT_OPTION_INVALID_CONDITION_TITLE',
      }),
    );

    rerender();
    expect(mockAddNotification).toHaveBeenCalledTimes(1);
  });

  it('waits for the program from context before evaluating conditions', () => {
    mockUseClinicalAppData.mockReturnValue({
      program: null,
      isProgramLoading: true,
    });
    const { result } = renderHook(
      () =>
        usePrintOptions({
          ...base,
          printOptions: [
            opt('UK_DOC', "program.attributes.PROGRAM_COUNTRY = 'UK'"),
          ],
        }),
      { wrapper },
    );
    expect(result.current.isLoading).toBe(true);
    expect(result.current.printOptions).toEqual([]);
  });
});
