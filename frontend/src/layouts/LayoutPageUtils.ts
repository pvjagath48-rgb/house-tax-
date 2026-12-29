import type { LayoutPageMeta } from './LayoutPageContext';

export function pageMetaSignature(meta: LayoutPageMeta): string {
  const breadcrumbs = (meta.breadcrumbs ?? []).map(({ label, to }) => `${label}:${to ?? ''}`);
  const node = meta.headerActions;
  if (!node || typeof node !== 'object' || !('type' in node)) {
    return JSON.stringify({ breadcrumbs, node: node ?? null });
  }

  const element = node as { type?: unknown; props?: Record<string, unknown> };
  const props = Object.entries(element.props ?? {}).reduce<Record<string, unknown>>(
    (result, [key, value]) => {
      result[key] = typeof value === 'function' ? '[function]' : value;
      return result;
    },
    {},
  );
  return JSON.stringify({ breadcrumbs, type: String(element.type), props });
}
