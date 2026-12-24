import type { BedViewMode } from '@bahmni/widgets';
import { createContext, ReactNode, useContext, useMemo, useState } from 'react';

export type { BedViewMode };

interface BedViewModeContextType {
  view: BedViewMode;
  setView: (view: BedViewMode) => void;
  toggle: () => void;
}

const BedViewModeContext = createContext<BedViewModeContextType | undefined>(
  undefined,
);

/** Session-scoped bed view preference: survives route and tab changes, resets on reload. */
export const BedViewModeProvider = ({ children }: { children: ReactNode }) => {
  const [view, setView] = useState<BedViewMode>('grid');

  const value = useMemo(
    () => ({
      view,
      setView,
      toggle: () =>
        setView((current) => (current === 'grid' ? 'list' : 'grid')),
    }),
    [view],
  );

  return (
    <BedViewModeContext.Provider value={value}>
      {children}
    </BedViewModeContext.Provider>
  );
};

export const useBedViewMode = (): BedViewModeContextType => {
  const context = useContext(BedViewModeContext);
  if (!context) {
    throw new Error('useBedViewMode must be used within a BedViewModeProvider');
  }
  return context;
};
