import { Menu } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Breadcrumbs, type BreadcrumbItem } from '../components/layout/Breadcrumbs';
import type { NavItem } from '../components/layout/MobileNavigation';
import { Sidebar } from '../components/layout/Sidebar';
import { ThemeSwitcher } from '../components/layout/ThemeSwitcher';
import { IconButton } from '../components/ui/Button';
import { Drawer } from '../components/ui/Drawer';

export interface DashboardShellProps {
  roleLabel: string;
  navItems: ReadonlyArray<NavItem>;
  breadcrumbs?: ReadonlyArray<BreadcrumbItem>;
  headerActions?: ReactNode;
  sidebarFooter?: ReactNode;
  collapsible?: boolean;
  children: ReactNode;
}

export function DashboardShell({
  roleLabel,
  navItems,
  breadcrumbs,
  headerActions,
  sidebarFooter,
  collapsible = false,
  children,
}: DashboardShellProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  // A dashboard route change should always present the new page from its
  // beginning. Without this, switching from a scrolled page can look like the
  // sidebar click did nothing because the next page opens at the old scroll
  // position.
  useEffect(() => {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [location.pathname, location.search]);

  return (
    <div className="relative flex min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-primary)]">
      <div className="hidden lg:block lg:shrink-0">
        <div className="sticky top-0 h-screen">
          <Sidebar
            items={navItems}
            roleLabel={roleLabel}
            footer={sidebarFooter}
            collapsed={collapsed}
            onToggleCollapse={collapsible ? () => setCollapsed((prev) => !prev) : undefined}
          />
        </div>
      </div>

      <Drawer
        open={mobileSidebarOpen}
        onClose={() => setMobileSidebarOpen(false)}
        title={roleLabel}
        side="left"
        className="p-0"
      >
        <Sidebar
          items={navItems}
          roleLabel={roleLabel}
          footer={sidebarFooter}
          onNavigate={() => setMobileSidebarOpen(false)}
          className="border-r-0 px-0 py-0"
        />
      </Drawer>

      <div className="relative flex min-w-0 flex-1 flex-col">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="nivara-grid-bg absolute inset-0 opacity-20" />
          <div className="absolute -top-28 right-12 h-72 w-72 rounded-full bg-[var(--color-emerald-primary)]/7 blur-[120px]" />
        </div>

        <header className="sticky top-0 z-[var(--z-sticky)] flex h-[var(--navbar-height)] items-center justify-between gap-4 border-b border-[var(--color-border)] bg-[var(--color-bg-primary)]/95 px-4 shadow-[0_8px_32px_rgba(0,0,0,0.28)] backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <IconButton
              variant="outline"
              aria-label="Open sidebar navigation"
              onClick={() => setMobileSidebarOpen(true)}
              icon={<Menu className="h-5 w-5" aria-hidden="true" />}
              className="lg:hidden"
            />
            {breadcrumbs && breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {headerActions}
            <ThemeSwitcher />
          </div>
        </header>

        <main className="relative z-10 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
