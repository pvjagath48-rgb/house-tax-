import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '../../utils/cn';
import { prefetchRoute } from '../../utils/routePrefetch';
import { BrandMark } from '../common/BrandMark';
import type { NavItem } from './MobileNavigation';

export interface SidebarProps {
  items: ReadonlyArray<NavItem>;
  roleLabel?: string;
  footer?: ReactNode;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  className?: string;
}

export function Sidebar({
  items,
  roleLabel = 'Portal',
  footer,
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  className,
}: SidebarProps) {
  return (
    <aside
      aria-label={`${roleLabel} navigation`}
      className={cn(
        'flex h-full w-full flex-col overflow-y-auto border-r border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3 py-5 transition-[width] duration-200',
        collapsed ? 'lg:w-[80px]' : 'lg:w-[var(--sidebar-width)] px-4 py-6',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2 px-1">
        {!collapsed ? (
          <div>
            <BrandMark size="sm" withTagline />
            <span className="type-caption mt-3 inline-flex rounded-full border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] px-2.5 py-0.5 font-semibold text-[var(--color-emerald-primary)] uppercase">
              {roleLabel}
            </span>
          </div>
        ) : (
          <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] font-display text-sm font-bold text-[var(--color-emerald-primary)]">
            N
          </div>
        )}

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:border-[var(--color-emerald-border)] hover:text-[var(--color-text-primary)] lg:inline-flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      <nav className="mt-6 flex flex-1 flex-col gap-1">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/admin/dashboard'}
            title={collapsed ? item.label : undefined}
            onClick={onNavigate}
            onMouseEnter={() => prefetchRoute(item.to)}
            onPointerDown={() => prefetchRoute(item.to)}
            onFocus={() => prefetchRoute(item.to)}
            onTouchStart={() => prefetchRoute(item.to)}
            className={({ isActive }) =>
              cn(
                'flex min-h-[42px] items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-colors',
                collapsed && 'justify-center px-2',
                isActive
                  ? 'border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] text-[var(--color-emerald-primary)]'
                  : 'border border-transparent text-[var(--color-text-secondary)] hover:bg-white/[0.04] hover:text-[var(--color-text-primary)]',
              )
            }
          >
            <span className="shrink-0">{item.icon}</span>
            {!collapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {footer && <div className="mt-5 border-t border-[var(--color-border)] pt-4">{footer}</div>}
    </aside>
  );
}
