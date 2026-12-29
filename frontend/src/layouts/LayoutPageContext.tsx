import { createContext, useContext, type ReactNode } from 'react';
import type { LayoutPageContextValue } from './LayoutPageUtils';

const LayoutPageContext = createContext<LayoutPageContextValue | null>(null);

export function LayoutPageProvider({
  value,
  children,
}: {
  value: LayoutPageContextValue;
  children: ReactNode;
}) {
  return <LayoutPageContext.Provider value={value}>{children}</LayoutPageContext.Provider>;
}

export function useLayoutPageContext(): LayoutPageContextValue | null {
  return useContext(LayoutPageContext);
}

