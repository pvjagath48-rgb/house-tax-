import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  CreditCard,
  FileText,
  LayoutDashboard,
  LineChart,
  LogOut,
  Mail,
  MailCheck,
  MapPin,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import type { BreadcrumbItem } from '../components/layout/Breadcrumbs';
import type { NavItem } from '../components/layout/MobileNavigation';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { adminService } from '../services/admin.service';
import { DashboardShell } from './DashboardShell';
import {
  LayoutPageProvider,
  useLayoutPageContext,
  type LayoutPageMeta,
} from './LayoutPageContext';
import { PageContentSkeleton } from './PageContentSkeleton';
import { pageMetaSignature } from './LayoutPageUtils';

const ADMIN_NAV_ITEMS: ReadonlyArray<NavItem> = [
  {
    label: 'Overview',
    to: '/admin/dashboard',
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Analytics',
    to: '/admin/analytics',
    icon: <LineChart className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Citizens',
    to: '/admin/citizens',
    icon: <Users className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Properties',
    to: '/admin/properties',
    icon: <Building2 className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Property Verification',
    to: '/admin/verification',
    icon: <ClipboardCheck className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Tax Rules',
    to: '/admin/tax-rules',
    icon: <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Tax Assessments',
    to: '/admin/assessments',
    icon: <FileText className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Payments',
    to: '/admin/payments',
    icon: <CreditCard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Defaulters',
    to: '/admin/defaulters',
    icon: <AlertTriangle className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Ward Management',
    to: '/admin/wards',
    icon: <MapPin className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Reports & Analytics',
    to: '/admin/reports',
    icon: <BarChart3 className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Notifications',
    to: '/admin/notifications',
    icon: <Bell className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Communications',
    to: '/admin/communications',
    icon: <MailCheck className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Email Templates',
    to: '/admin/notification-templates',
    icon: <Mail className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Activity Logs',
    to: '/admin/activity-logs',
    icon: <Activity className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'System Settings',
    to: '/admin/settings',
    icon: <Settings className="h-4 w-4" aria-hidden="true" />,
  },
];

export interface AdminLayoutProps {
  navItems?: ReadonlyArray<NavItem>;
  breadcrumbs?: ReadonlyArray<BreadcrumbItem>;
  headerActions?: ReactNode;
  sidebarFooter?: ReactNode;
  children?: ReactNode;
}

export function AdminLayout({
  navItems = ADMIN_NAV_ITEMS,
  breadcrumbs = [{ label: 'Admin Console', to: '/admin/dashboard' }],
  headerActions,
  sidebarFooter,
  children,
}: AdminLayoutProps) {
  const parentLayout = useLayoutPageContext();
  const location = useLocation();
  const pageMeta: LayoutPageMeta = { breadcrumbs, headerActions, sidebarFooter };
  const signature = pageMetaSignature(pageMeta);
  const registeredSignature = useRef('');
  const pageMetaRef = useRef(pageMeta);
  pageMetaRef.current = pageMeta;
  const [page, setPage] = useState<LayoutPageMeta>({ breadcrumbs, headerActions, sidebarFooter });
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [globalSearch, setGlobalSearch] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  const register = (_path: string, meta: LayoutPageMeta) => {
    setPage((current) => (pageMetaSignature(current) === pageMetaSignature(meta) ? current : meta));
  };
  const unregister = () =>
    setPage((current) => ({
      ...current,
      breadcrumbs: undefined,
      headerActions: undefined,
      sidebarFooter: undefined,
    }));

  useEffect(() => {
    if (!parentLayout) return;
    if (registeredSignature.current !== signature) {
      registeredSignature.current = signature;
      parentLayout.register(location.pathname, pageMetaRef.current);
    }
    return () => parentLayout.unregister(location.pathname);
  }, [location.pathname, parentLayout, signature]);

  const { data: overview } = useQuery({
    // Share the dashboard overview request with AdminDashboardPage instead of
    // starting a second identical request for the header badge.
    queryKey: ['admin', 'overview', { from: undefined, to: undefined }],
    queryFn: ({ signal }) => adminService.getOverview({}, signal),
    enabled: Boolean(user && (user.role === 'admin' || user.role === 'super_admin')),
  });

  if (parentLayout) return <>{children}</>;

  const pendingApprovals = overview?.pendingPropertyApprovals ?? 0;

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    navigate(`/admin/properties?search=${encodeURIComponent(q)}`);
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    notify({
      tone: 'info',
      title: 'Administrator Signed Out',
      description: 'Admin session terminated securely.',
    });
    navigate('/admin/login', { replace: true });
  };

  const todayFormatted = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const roleBadgeLabel = user?.role === 'super_admin' ? 'Super Admin' : 'Admin';
  const initials = (user?.full_name ?? 'Admin')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <DashboardShell
      roleLabel="Municipal Admin"
      navItems={navItems}
      breadcrumbs={page.breadcrumbs}
      collapsible
      headerActions={
        <div className="flex items-center gap-2.5">
            {page.headerActions}

          <form onSubmit={handleSearch} className="relative hidden md:block">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Jump to property #"
              aria-label="Search properties from header"
              className="h-9 w-44 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] pr-3 pl-8 text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-emerald-border)] focus:outline-none xl:w-56"
            />
          </form>

          <span className="hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs text-[var(--color-text-secondary)] xl:inline-flex">
            {todayFormatted}
          </span>

          <Link
            to="/admin/notifications"
            aria-label={`Notifications and ${pendingApprovals} pending property approvals`}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-emerald-border)] hover:text-[var(--color-text-primary)]"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {pendingApprovals > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-emerald-primary)] px-1 text-[10px] font-bold text-[var(--color-text-inverse)]">
                {pendingApprovals > 9 ? '9+' : pendingApprovals}
              </span>
            )}
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Open administrator menu"
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-border-strong)]"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-emerald-muted)] text-[11px] font-semibold text-[var(--color-emerald-primary)]">
                {initials}
              </span>
              <span className="hidden max-w-[110px] truncate sm:inline">
                {user?.full_name ?? 'Admin'}
              </span>
              <span className="hidden rounded bg-[var(--color-emerald-muted)] px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[var(--color-emerald-primary)] uppercase sm:inline">
                {roleBadgeLabel}
              </span>
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-56 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)] p-1.5 shadow-[var(--shadow-elevated)]"
              >
                <div className="border-b border-[var(--color-border)] px-3 py-2 text-xs">
                  <p className="font-medium text-[var(--color-text-primary)]">{user?.full_name}</p>
                  <p className="truncate text-[var(--color-text-muted)]">{user?.email}</p>
                </div>
                <Link
                  to="/admin/settings"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="mt-1 flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-sm text-[var(--color-text-primary)] hover:bg-white/5"
                >
                  <Shield className="h-4 w-4 text-[var(--color-emerald-primary)]" />
                  System Settings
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
            className="flex min-h-[42px] w-full cursor-pointer items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-white/5 hover:text-[var(--color-error)]"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Logout</span>
          </button>
        )
      }
    >
      <LayoutPageProvider value={{ register, unregister }}>
        <Suspense fallback={<PageContentSkeleton />}>
          {children ?? <Outlet />}
        </Suspense>
      </LayoutPageProvider>
    </DashboardShell>
  );
}
