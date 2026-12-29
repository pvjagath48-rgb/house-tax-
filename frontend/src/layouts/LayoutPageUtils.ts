import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { BreadcrumbItem } from '../components/layout/Breadcrumbs';

export interface LayoutPageMeta {
  breadcrumbs?: ReadonlyArray<BreadcrumbItem>;
  headerActions?: ReactNode;
  sidebarFooter?: ReactNode;
}

export interface LayoutPageContextValue {
  register: (path: string, meta: LayoutPageMeta) => void;
  unregister: (path: string) => void;
}

const EMPTY_PAGE_META: LayoutPageMeta = {};

function serializeNode(node: unknown, depth = 0): unknown {
  if (depth > 5) return '[max-depth]';
  if (node === null || node === undefined) return null;
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean') {
    return node;
  }
  if (typeof node === 'function') return '[function]';
  if (Array.isArray(node)) {
    return node.map((item) => serializeNode(item, depth + 1));
  }
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if ('type' in obj && 'props' in obj) {
      const props = (obj.props ?? {}) as Record<string, unknown>;
      const serializedProps: Record<string, unknown> = {};
      for (const key of Object.keys(props).sort()) {
        serializedProps[key] = serializeNode(props[key], depth + 1);
      }
      const typeName =
        typeof obj.type === 'function'
          ? (obj.type as { name?: string }).name || 'Component'
          : String(obj.type);
      return { type: typeName, key: obj.key ?? null, props: serializedProps };
    }
    return '[object]';
  }
  return String(node);
}

export function pageMetaSignature(meta: LayoutPageMeta): string {
  const breadcrumbs = (meta.breadcrumbs ?? []).map(({ label, to }) => `${label}:${to ?? ''}`);
  return JSON.stringify({
    breadcrumbs,
    headerActions: serializeNode(meta.headerActions),
    sidebarFooter: serializeNode(meta.sidebarFooter),
  });
}

export function useLayoutPageHost(fallbackMeta: LayoutPageMeta) {
  const [registeredPage, setRegisteredPage] = useState<LayoutPageMeta | null>(null);
  const activePathRef = useRef<string | null>(null);
  const activeSignatureRef = useRef<string>('');

  const register = useCallback((path: string, meta: LayoutPageMeta) => {
    const nextSignature = pageMetaSignature(meta);
    if (activePathRef.current === path && activeSignatureRef.current === nextSignature) {
      return;
    }
    activePathRef.current = path;
    activeSignatureRef.current = nextSignature;
    setRegisteredPage(meta);
  }, []);

  const unregister = useCallback((path: string) => {
    if (activePathRef.current !== path) return;
    activePathRef.current = null;
    activeSignatureRef.current = '';
    setRegisteredPage((current) => (current === null ? null : null));
  }, []);

  const contextValue = useMemo<LayoutPageContextValue>(
    () => ({ register, unregister }),
    [register, unregister],
  );

  return {
    page: registeredPage ?? fallbackMeta,
    contextValue,
    EMPTY_PAGE_META,
  };
}

export function useLayoutPageBridge(
  parentLayout: LayoutPageContextValue | null,
  path: string,
  pageMeta: LayoutPageMeta,
) {
  const signature = pageMetaSignature(pageMeta);
  const pageMetaRef = useRef(pageMeta);
  pageMetaRef.current = pageMeta;

  useEffect(() => {
    if (!parentLayout) return;
    parentLayout.register(path, pageMetaRef.current);
  }, [parentLayout, path, signature]);

  useEffect(() => {
    if (!parentLayout) return;
    return () => parentLayout.unregister(path);
  }, [parentLayout, path]);
}
