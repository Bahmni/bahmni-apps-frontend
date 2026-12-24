import { searchConceptByName } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useAdtNotesConcept } from '../useAdtNotesConcept';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  searchConceptByName: jest.fn(),
}));

const mockSearch = searchConceptByName as jest.Mock;

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

beforeEach(() => mockSearch.mockReset());

describe('useAdtNotesConcept', () => {
  it('FR-ADMIT-011: a found concept is reduced to uuid, name and the datatype display; the lookup asks for the minimal representation', async () => {
    mockSearch.mockResolvedValue({
      uuid: 'c1',
      name: { name: 'Adt Notes' },
      datatype: { display: 'Text' },
    });
    const { result } = renderHook(() => useAdtNotesConcept('Adt Notes', true), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({
      uuid: 'c1',
      name: 'Adt Notes',
      dataType: 'Text',
    });
    expect(mockSearch).toHaveBeenCalledWith(
      'Adt Notes',
      'custom:(uuid,name,datatype)',
    );
  });

  it('FR-ADMIT-011: without a configured concept name, or while the summary is closed, nothing is requested', () => {
    renderHook(() => useAdtNotesConcept(undefined, true), { wrapper });
    renderHook(() => useAdtNotesConcept('Adt Notes', false), { wrapper });

    expect(mockSearch).not.toHaveBeenCalled();
  });
});
