import { useContext, createContext } from 'react';

import { Summary } from './types';

// ----------------------------------------------------------------------

type KlantkaartContextValue = {
  summary: Summary;
  reloadSummary: VoidFunction;
};

export const KlantkaartContext = createContext<KlantkaartContextValue | null>(null);

export function useKlantkaart() {
  const context = useContext(KlantkaartContext);
  if (!context) throw new Error('useKlantkaart must be used inside KlantkaartLayout');
  return context;
}
