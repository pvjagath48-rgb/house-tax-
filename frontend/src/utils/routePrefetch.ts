type RouteLoader = () => Promise<unknown>;

// Keep route chunks warm while a user is deciding where to go. Vite deduplicates
// these imports with the matching React.lazy imports, so this does not download
// a second copy of a page chunk.
const routeLoaders: Record<string, RouteLoader> = {
  '/dashboard': () => import('../pages/portal/CitizenDashboardPage'),
  '/properties': () => import('../pages/portal/PropertiesListPage'),
  '/properties/register': () => import('../pages/portal/RegisterPropertyPage'),
  '/properties/:id': () => import('../pages/portal/PropertyDetailsPage'),
  '/assessments': () => import('../pages/portal/AssessmentsListPage'),
  '/assessments/:id': () => import('../pages/portal/AssessmentDetailPage'),
  '/payments': () => import('../pages/portal/PaymentsPage'),
  '/payments/history': () => import('../pages/portal/PaymentHistoryPage'),
  '/receipts': () => import('../pages/portal/ReceiptsListPage'),
  '/notifications': () => import('../pages/portal/NotificationsPage'),
  '/profile': () => import('../pages/portal/ProfilePage'),
  '/admin/dashboard': () => import('../pages/admin/AdminDashboardPage'),
  '/admin/analytics': () => import('../pages/admin/AdminAnalyticsPage'),
  '/admin/citizens': () => import('../pages/admin/AdminCitizensPage'),
  '/admin/citizens/:id': () => import('../pages/admin/AdminCitizenDetailPage'),
  '/admin/properties': () => import('../pages/admin/AdminPropertiesPage'),
  '/admin/properties/:id': () => import('../pages/admin/AdminPropertyDetailPage'),
  '/admin/verification': () => import('../pages/admin/AdminVerificationPage'),
  '/admin/tax-rules': () => import('../pages/admin/AdminTaxRulesPage'),
  '/admin/assessments': () => import('../pages/admin/AdminAssessmentsPage'),
  '/admin/payments': () => import('../pages/admin/AdminPaymentsPage'),
  '/admin/defaulters': () => import('../pages/admin/AdminDefaultersPage'),
  '/admin/wards': () => import('../pages/admin/AdminWardsPage'),
  '/admin/reports': () => import('../pages/admin/AdminReportsPage'),
  '/admin/notifications': () => import('../pages/admin/AdminNotificationsPage'),
  '/admin/communications': () => import('../pages/admin/AdminCommunicationsPage'),
  '/admin/notification-templates': () => import('../pages/admin/AdminNotificationTemplatesPage'),
  '/admin/activity-logs': () => import('../pages/admin/AdminActivityLogsPage'),
  '/admin/settings': () => import('../pages/admin/AdminSettingsPage'),
};

const prefetchedRoutes = new Set<string>();

export function prefetchRoute(path: string): void {
  const pathname = path.split('?')[0] ?? path;
  const loader =
    routeLoaders[pathname] ??
    (pathname.startsWith('/properties/') ? routeLoaders['/properties/:id'] : undefined) ??
    (pathname.startsWith('/assessments/') ? routeLoaders['/assessments/:id'] : undefined) ??
    (pathname.startsWith('/admin/citizens/') ? routeLoaders['/admin/citizens/:id'] : undefined) ??
    (pathname.startsWith('/admin/properties/') ? routeLoaders['/admin/properties/:id'] : undefined);
  if (!loader || prefetchedRoutes.has(pathname)) return;

  prefetchedRoutes.add(pathname);
  void loader().catch(() => {
    // The actual navigation will retry the chunk and show the normal error UI.
    prefetchedRoutes.delete(pathname);
  });
}
