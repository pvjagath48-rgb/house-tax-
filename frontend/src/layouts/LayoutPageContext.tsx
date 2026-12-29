import { createContext, useContext, type ReactNode } from 'react';
import type { BreadcrumbItem } from '../components/layout/Breadcrumbs';

export interface LayoutPageMeta {
  breadcrumbs?: ReadonlyArray<BreadcrumbItem>;
  headerActions?: ReactNode;
  sidebarFooter?: ReactNode;
}

interface LayoutPageContextValue {
  register: (path: string, meta: LayoutPageMeta) => void;
  unregister: (path: string) => void;
}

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

