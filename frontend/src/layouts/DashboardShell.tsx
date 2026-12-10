import { Menu } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Breadcrumbs, type BreadcrumbItem } from '../components/layout/Breadcrumbs';
import type { NavItem } from '../components/layout/MobileNavigation';
import { Sidebar } from '../components/layout/Sidebar';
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

  return (
    <div className="flex min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-primary)]">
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

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-[var(--z-sticky)] flex h-[var(--navbar-height)] items-center justify-between gap-4 border-b border-[var(--color-border)] bg-[var(--color-bg-primary)]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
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
          {headerActions && <div className="flex shrink-0 items-center gap-3">{headerActions}</div>}
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
