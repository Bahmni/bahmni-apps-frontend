import { act, renderHook } from '@testing-library/react';
import { ReactNode } from 'react';
import { BedViewModeProvider, useBedViewMode } from '../BedViewModeProvider';

const wrapper = ({ children }: { children: ReactNode }) => (
  <BedViewModeProvider>{children}</BedViewModeProvider>
);

describe('BedViewModeProvider', () => {
  it("FR-SHELL-025: the view defaults to 'grid'", () => {
    const { result } = renderHook(() => useBedViewMode(), { wrapper });

    expect(result.current.view).toBe('grid');
  });

  it('FR-SHELL-025: toggle flips between grid and list', () => {
    const { result } = renderHook(() => useBedViewMode(), { wrapper });

    act(() => result.current.toggle());
    expect(result.current.view).toBe('list');

    act(() => result.current.toggle());
    expect(result.current.view).toBe('grid');
  });

  it('FR-SHELL-025: useBedViewMode outside the provider throws a descriptive error', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useBedViewMode())).toThrow(
      'useBedViewMode must be used within a BedViewModeProvider',
    );

    spy.mockRestore();
  });
});
