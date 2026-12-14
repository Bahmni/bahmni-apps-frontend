import { useProgramDetails, type PrintOption } from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { usePrintOptions } from '../usePrintOptions';

const mockAddNotification = jest.fn();
jest.mock('@bahmni/widgets', () => ({
  useProgramDetails: jest.fn(),
  useNotification: () => ({ addNotification: mockAddNotification }),
}));
jest.mock('@bahmni/services', () => ({
  hasPrivilege: jest.fn(() => true),
  useTranslation: () => ({ t: (key: string) => key }),
}));

const mockUseProgramDetails = useProgramDetails as jest.Mock;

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
  programUUID: 'prog1',
  programFields: [{ name: 'PROGRAM_COUNTRY' }],
};

describe('usePrintOptions', () => {
  beforeEach(() => {
    mockAddNotification.mockClear();
    mockUseProgramDetails.mockReturnValue({
      data: { attributes: { PROGRAM_COUNTRY: 'UK' } },
      isLoading: false,
      dataUpdatedAt: 1,
    });
  });

  it('does not load the program when no option has a condition', () => {
    const { result } = renderHook(
      () => usePrintOptions({ ...base, printOptions: [opt('A')] }),
      { wrapper },
    );
    expect(mockUseProgramDetails).toHaveBeenCalledWith(
      'prog1',
      base.programFields,
      false,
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
    expect(mockUseProgramDetails).toHaveBeenCalledWith(
      'prog1',
      base.programFields,
      true,
    );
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
});
