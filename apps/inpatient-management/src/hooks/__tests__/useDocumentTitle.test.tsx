import { renderHook } from '@testing-library/react';
import { useDocumentTitle } from '../useDocumentTitle';

describe('useDocumentTitle', () => {
  const originalTitle = document.title;

  beforeEach(() => {
    document.title = 'IPD';
  });

  afterAll(() => {
    document.title = originalTitle;
  });

  it('BM-SHELL-24: follows a changed title', () => {
    const { rerender } = renderHook(({ title }) => useDocumentTitle(title), {
      initialProps: { title: 'Inpatient Management' },
    });

    rerender({ title: 'Gestión de hospitalización' });

    expect(document.title).toBe('Gestión de hospitalización');
  });
});
