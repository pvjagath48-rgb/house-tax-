import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  CreditCard,
  FileCheck2,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Receipt,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import type { BreadcrumbItem } from '../components/layout/Breadcrumbs';
import type { NavItem } from '../components/layout/MobileNavigation';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { notificationService } from '../services/notification.service';
import { warmRouteChunks } from '../utils/routePrefetch';
import { DashboardShell } from './DashboardShell';
import { LayoutPageProvider, useLayoutPageContext } from './LayoutPageContext';
import { PageContentSkeleton } from './PageContentSkeleton';
import { useLayoutPageBridge, useLayoutPageHost, type LayoutPageMeta } from './LayoutPageUtils';

const CITIZEN_NAV_ITEMS: ReadonlyArray<NavItem> = [
  {
    label: 'Overview',
    to: '/dashboard',
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'My Properties',
    to: '/properties',
    icon: <Building2 className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Register Property',
    to: '/properties/register',
    icon: <PlusCircle className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Tax Assessments',
    to: '/assessments',
    icon: <FileCheck2 className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Payments',
    to: '/payments',
    icon: <CreditCard className="h-4 w-4" aria-hidden="true" />,
  },
  { label: 'Receipts', to: '/receipts', icon: <Receipt className="h-4 w-4" aria-hidden="true" /> },
  {
    label: 'Notifications',
    to: '/notifications',
    icon: <Bell className="h-4 w-4" aria-hidden="true" />,
  },
  { label: 'My Profile', to: '/profile', icon: <User className="h-4 w-4" aria-hidden="true" /> },
  {
    label: 'Help & Support',
    to: '/contact',
    icon: <HelpCircle className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Admin Login',
    to: '/admin/login',
    icon: <ShieldCheck className="h-4 w-4" aria-hidden="true" />,
  },
];

export interface CitizenLayoutProps {
  navItems?: ReadonlyArray<NavItem>;
  breadcrumbs?: ReadonlyArray<BreadcrumbItem>;
  headerActions?: ReactNode;
  sidebarFooter?: ReactNode;
  children?: ReactNode;
}

export function CitizenLayout({
  navItems = CITIZEN_NAV_ITEMS,
  breadcrumbs = [{ label: 'Citizen Portal', to: '/dashboard' }],
  headerActions,
  sidebarFooter,
  children,
}: CitizenLayoutProps) {
  const parentLayout = useLayoutPageContext();
  const location = useLocation();
  const pageMeta: LayoutPageMeta = { breadcrumbs, headerActions, sidebarFooter };
  useLayoutPageBridge(parentLayout, location.pathname, pageMeta);
  const { page, contextValue } = useLayoutPageHost(pageMeta);
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['citizen-notifications', 'badge'],
    queryFn: ({ signal }) => notificationService.unreadCount(signal),
    enabled: Boolean(!parentLayout && user),
    staleTime: 30_000,
  });

  useEffect(() => {
    if (parentLayout) return;
    return warmRouteChunks(navItems.map((item) => item.to));
  }, [navItems, parentLayout]);

  if (parentLayout) return <>{children}</>;

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    notify({ tone: 'info', title: 'Signed Out', description: 'Your session has been closed.' });
    navigate('/login', { replace: true });
  };

  const initials = (user?.full_name ?? 'Citizen')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <DashboardShell
      roleLabel="Citizen Portal"
      navItems={navItems}
      breadcrumbs={page.breadcrumbs}
      headerActions={
        <div className="flex items-center gap-2.5">
          {page.headerActions}
          <Link
            to="/notifications"
            aria-label={`Notifications (${unreadCount} unread)`}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-emerald-border)] hover:text-[var(--color-text-primary)]"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-emerald-primary)] px-1 text-[10px] font-bold text-[var(--color-text-inverse)]">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Open citizen account menu"
              className="inline-flex h-10 cursor-pointer items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-border-strong)]"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-emerald-muted)] text-xs font-semibold text-[var(--color-emerald-primary)]">
                {initials}
              </span>
              <span className="hidden max-w-[140px] truncate sm:inline">
                {user?.full_name ?? 'Citizen'}
              </span>
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-52 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)] p-1.5 shadow-[var(--shadow-elevated)]"
              >
                <Link
                  to="/profile"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-sm text-[var(--color-text-primary)] hover:bg-white/5"
                >
                  <User className="h-4 w-4 text-[var(--color-emerald-primary)]" />
                  My Profile
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleLogout()}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-left text-sm text-[var(--color-error)] hover:bg-white/5"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      }
      sidebarFooter={
        page.sidebarFooter ?? (
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-white/5 hover:text-[var(--color-error)]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Logout</span>
          </button>
        )
      }
    >
      <LayoutPageProvider value={contextValue}>
        <Suspense fallback={<PageContentSkeleton />}>
          {children ?? <Outlet />}
        </Suspense>
      </LayoutPageProvider>
    </DashboardShell>
  );
}
