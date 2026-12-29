import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { LoadingSpinner } from './components/feedback/LoadingSpinner';
import { ToastProvider } from './components/feedback/Toast';
import { AuthProvider } from './context/AuthContext';
import { ReducedMotionProvider } from './context/ReducedMotionContext';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((mod) => ({ default: mod.LandingPage })),
);
const LoginPage = lazy(() =>
  import('./pages/auth/LoginPage').then((mod) => ({ default: mod.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('./pages/auth/RegisterPage').then((mod) => ({ default: mod.RegisterPage })),
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((mod) => ({ default: mod.NotFoundPage })),
);
const CitizenLayout = lazy(() =>
  import('./layouts/CitizenLayout').then((mod) => ({ default: mod.CitizenLayout })),
);
const AdminLayout = lazy(() =>
  import('./layouts/AdminLayout').then((mod) => ({ default: mod.AdminLayout })),
);

const DesktopCursor = lazy(() =>
  import('./components/common/DesktopCursor').then((mod) => ({ default: mod.DesktopCursor })),
);
const AdminLoginPage = lazy(() =>
  import('./pages/admin/AdminLoginPage').then((mod) => ({ default: mod.AdminLoginPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/auth/ForgotPasswordPage').then((mod) => ({ default: mod.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import('./pages/auth/ResetPasswordPage').then((mod) => ({ default: mod.ResetPasswordPage })),
);
const LegalInfoPage = lazy(() =>
  import('./pages/LegalInfoPage').then((mod) => ({ default: mod.LegalInfoPage })),
);
const UnauthorizedPage = lazy(() =>
  import('./pages/UnauthorizedPage').then((mod) => ({ default: mod.UnauthorizedPage })),
);

const DesignSystemShowcasePage = lazy(() =>
  import('./pages/DesignSystemShowcasePage').then((mod) => ({
    default: mod.DesignSystemShowcasePage,
  })),
);

const CitizenDashboardPage = lazy(() =>
  import('./pages/portal/CitizenDashboardPage').then((mod) => ({
    default: mod.CitizenDashboardPage,
  })),
);
const PropertiesListPage = lazy(() =>
  import('./pages/portal/PropertiesListPage').then((mod) => ({
    default: mod.PropertiesListPage,
  })),
);
const RegisterPropertyPage = lazy(() =>
  import('./pages/portal/RegisterPropertyPage').then((mod) => ({
    default: mod.RegisterPropertyPage,
  })),
);
const PropertyDetailsPage = lazy(() =>
  import('./pages/portal/PropertyDetailsPage').then((mod) => ({
    default: mod.PropertyDetailsPage,
  })),
);
const AssessmentsListPage = lazy(() =>
  import('./pages/portal/AssessmentsListPage').then((mod) => ({
    default: mod.AssessmentsListPage,
  })),
);
const AssessmentDetailPage = lazy(() =>
  import('./pages/portal/AssessmentDetailPage').then((mod) => ({
    default: mod.AssessmentDetailPage,
  })),
);
const PaymentsPage = lazy(() =>
  import('./pages/portal/PaymentsPage').then((mod) => ({
    default: mod.PaymentsPage,
  })),
);
const PaymentHistoryPage = lazy(() =>
  import('./pages/portal/PaymentHistoryPage').then((mod) => ({
    default: mod.PaymentHistoryPage,
  })),
);
const ReceiptsListPage = lazy(() =>
  import('./pages/portal/ReceiptsListPage').then((mod) => ({
    default: mod.ReceiptsListPage,
  })),
);
const ReceiptDetailPage = lazy(() =>
  import('./pages/portal/ReceiptDetailPage').then((mod) => ({
    default: mod.ReceiptDetailPage,
  })),
);
const NotificationsPage = lazy(() =>
  import('./pages/portal/NotificationsPage').then((mod) => ({
    default: mod.NotificationsPage,
  })),
);
const ProfilePage = lazy(() =>
  import('./pages/portal/ProfilePage').then((mod) => ({
    default: mod.ProfilePage,
  })),
);

const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((mod) => ({
    default: mod.AdminDashboardPage,
  })),
);
const AdminAnalyticsPage = lazy(() =>
  import('./pages/admin/AdminAnalyticsPage').then((mod) => ({
    default: mod.AdminAnalyticsPage,
  })),
);
const AdminCitizensPage = lazy(() =>
  import('./pages/admin/AdminCitizensPage').then((mod) => ({
    default: mod.AdminCitizensPage,
  })),
);
const AdminCitizenDetailPage = lazy(() =>
  import('./pages/admin/AdminCitizenDetailPage').then((mod) => ({
    default: mod.AdminCitizenDetailPage,
  })),
);
const AdminPropertiesPage = lazy(() =>
  import('./pages/admin/AdminPropertiesPage').then((mod) => ({
    default: mod.AdminPropertiesPage,
  })),
);
const AdminPropertyDetailPage = lazy(() =>
  import('./pages/admin/AdminPropertyDetailPage').then((mod) => ({
    default: mod.AdminPropertyDetailPage,
  })),
);
const AdminVerificationPage = lazy(() =>
  import('./pages/admin/AdminVerificationPage').then((mod) => ({
    default: mod.AdminVerificationPage,
  })),
);
const AdminTaxRulesPage = lazy(() =>
  import('./pages/admin/AdminTaxRulesPage').then((mod) => ({
    default: mod.AdminTaxRulesPage,
  })),
);
const AdminAssessmentsPage = lazy(() =>
  import('./pages/admin/AdminAssessmentsPage').then((mod) => ({
    default: mod.AdminAssessmentsPage,
  })),
);
const AdminPaymentsPage = lazy(() =>
  import('./pages/admin/AdminPaymentsPage').then((mod) => ({
    default: mod.AdminPaymentsPage,
  })),
);
const AdminDefaultersPage = lazy(() =>
  import('./pages/admin/AdminDefaultersPage').then((mod) => ({
    default: mod.AdminDefaultersPage,
  })),
);
const AdminWardsPage = lazy(() =>
  import('./pages/admin/AdminWardsPage').then((mod) => ({
    default: mod.AdminWardsPage,
  })),
);
const AdminReportsPage = lazy(() =>
  import('./pages/admin/AdminReportsPage').then((mod) => ({
    default: mod.AdminReportsPage,
  })),
);
const AdminNotificationsPage = lazy(() =>
  import('./pages/admin/AdminNotificationsPage').then((mod) => ({
    default: mod.AdminNotificationsPage,
  })),
);
const AdminCommunicationsPage = lazy(() =>
  import('./pages/admin/AdminCommunicationsPage').then((mod) => ({
    default: mod.AdminCommunicationsPage,
  })),
);
const AdminNotificationTemplatesPage = lazy(() =>
  import('./pages/admin/AdminNotificationTemplatesPage').then((mod) => ({
    default: mod.AdminNotificationTemplatesPage,
  })),
);
const AdminActivityLogsPage = lazy(() =>
  import('./pages/admin/AdminActivityLogsPage').then((mod) => ({
    default: mod.AdminActivityLogsPage,
  })),
);
const AdminSettingsPage = lazy(() =>
  import('./pages/admin/AdminSettingsPage').then((mod) => ({
    default: mod.AdminSettingsPage,
  })),
);

const ADMIN_ROLES = ['admin', 'super_admin'] as const;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Dashboard pages share a lot of data. Keep it warm so navigation does
      // not refetch the same records every time a page is revisited.
      staleTime: 2 * 60_000,
      gcTime: 30 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function FinePointerCursorGate() {
  const [enableDesktopCursor, setEnableDesktopCursor] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const finePointer = window.matchMedia('(pointer: fine) and (hover: hover)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setEnableDesktopCursor(finePointer.matches && !reduced.matches);
    sync();
    finePointer.addEventListener('change', sync);
    reduced.addEventListener('change', sync);
    return () => {
      finePointer.removeEventListener('change', sync);
      reduced.removeEventListener('change', sync);
    };
  }, []);

  if (!enableDesktopCursor) return null;

  return (
    <Suspense fallback={null}>
      <DesktopCursor />
    </Suspense>
  );
}

export function App() {
  return (
    <ReducedMotionProvider>
      <ToastProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <FinePointerCursorGate />
              <Suspense
                fallback={
                  <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg-primary)]">
                    <LoadingSpinner size="lg" label="Loading NIVARA..." />
                  </div>
                }
              >
                <Routes>
                  {/* Public Routes */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/privacy" element={<LegalInfoPage topic="privacy" />} />
                  <Route path="/terms" element={<LegalInfoPage topic="terms" />} />
                  <Route path="/contact" element={<LegalInfoPage topic="contact" />} />
                  <Route path="/unauthorized" element={<UnauthorizedPage />} />
                  <Route path="/admin/login" element={<AdminLoginPage />} />
                  <Route path="/design-system" element={<DesignSystemShowcasePage />} />

                  {/* Protected Citizen Portal Routes */}
                  <Route
                    element={
                      <ProtectedRoute>
                        <CitizenLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route path="/dashboard" element={<CitizenDashboardPage />} />
                    <Route path="/properties" element={<PropertiesListPage />} />
                    <Route path="/properties/register" element={<RegisterPropertyPage />} />
                    <Route path="/properties/:id" element={<PropertyDetailsPage />} />
                    <Route path="/assessments" element={<AssessmentsListPage />} />
                    <Route path="/assessments/:id" element={<AssessmentDetailPage />} />
                    <Route path="/payments" element={<PaymentsPage />} />
                    <Route path="/payments/history" element={<PaymentHistoryPage />} />
                    <Route path="/receipts" element={<ReceiptsListPage />} />
                    <Route path="/receipts/:id" element={<ReceiptDetailPage />} />
                    <Route path="/notifications" element={<NotificationsPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                  </Route>

                  {/* Protected Admin Console Routes */}
                  <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                  <Route
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                    <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
                    <Route path="/admin/citizens" element={<AdminCitizensPage />} />
                    <Route path="/admin/citizens/:id" element={<AdminCitizenDetailPage />} />
                    <Route path="/admin/properties" element={<AdminPropertiesPage />} />
                    <Route path="/admin/properties/:id" element={<AdminPropertyDetailPage />} />
                    <Route path="/admin/verification" element={<AdminVerificationPage />} />
                    <Route path="/admin/tax-rules" element={<AdminTaxRulesPage />} />
                    <Route path="/admin/assessments" element={<AdminAssessmentsPage />} />
                    <Route path="/admin/payments" element={<AdminPaymentsPage />} />
                    <Route path="/admin/defaulters" element={<AdminDefaultersPage />} />
                    <Route path="/admin/wards" element={<AdminWardsPage />} />
                    <Route path="/admin/reports" element={<AdminReportsPage />} />
                    <Route path="/admin/notifications" element={<AdminNotificationsPage />} />
                    <Route path="/admin/communications" element={<AdminCommunicationsPage />} />
                    <Route
                      path="/admin/notification-templates"
                      element={<AdminNotificationTemplatesPage />}
                    />
                    <Route path="/admin/activity-logs" element={<AdminActivityLogsPage />} />
                    <Route path="/admin/settings" element={<AdminSettingsPage />} />
                  </Route>
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </AuthProvider>
        </QueryClientProvider>
      </ToastProvider>
    </ReducedMotionProvider>
  );
}

export default App;
