import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { LoadingSpinner } from './components/feedback/LoadingSpinner';
import { ToastProvider } from './components/feedback/Toast';
import { AuthProvider } from './context/AuthContext';
import { ReducedMotionProvider } from './context/ReducedMotionContext';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { LandingPage } from './pages/LandingPage';
import { NotFoundPage } from './pages/NotFoundPage';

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
                    path="/dashboard"
                    element={
                      <ProtectedRoute>
                        <CitizenDashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/properties"
                    element={
                      <ProtectedRoute>
                        <PropertiesListPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/properties/register"
                    element={
                      <ProtectedRoute>
                        <RegisterPropertyPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/properties/:id"
                    element={
                      <ProtectedRoute>
                        <PropertyDetailsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/assessments"
                    element={
                      <ProtectedRoute>
                        <AssessmentsListPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/assessments/:id"
                    element={
                      <ProtectedRoute>
                        <AssessmentDetailPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/payments"
                    element={
                      <ProtectedRoute>
                        <PaymentsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/payments/history"
                    element={
                      <ProtectedRoute>
                        <PaymentHistoryPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/receipts"
                    element={
                      <ProtectedRoute>
                        <ReceiptsListPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/receipts/:id"
                    element={
                      <ProtectedRoute>
                        <ReceiptDetailPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/notifications"
                    element={
                      <ProtectedRoute>
                        <NotificationsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute>
                        <ProfilePage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Protected Admin Console Routes */}
                  <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                  <Route
                    path="/admin/dashboard"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminDashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/analytics"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminAnalyticsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/citizens"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminCitizensPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/citizens/:id"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminCitizenDetailPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/properties"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminPropertiesPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/properties/:id"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminPropertyDetailPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/verification"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminVerificationPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/tax-rules"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminTaxRulesPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/assessments"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminAssessmentsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/payments"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminPaymentsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/defaulters"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminDefaultersPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/wards"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminWardsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/reports"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminReportsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/notifications"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminNotificationsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/communications"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminCommunicationsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/notification-templates"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminNotificationTemplatesPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/activity-logs"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminActivityLogsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/settings"
                    element={
                      <ProtectedRoute
                        allowedRoles={ADMIN_ROLES}
                        redirectTo="/admin/login"
                        unauthorizedTo="/unauthorized"
                      >
                        <AdminSettingsPage />
                      </ProtectedRoute>
                    }
                  />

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
