import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import type { UserRole } from '../../types/portal';
import { LoadingSpinner } from '../feedback/LoadingSpinner';
import { SkeletonLoader } from '../feedback/SkeletonLoader';

export interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: ReadonlyArray<UserRole>;
  redirectTo?: string;
  unauthorizedTo?: string;
}

export function ProtectedRoute({
  children,
  allowedRoles = ['citizen', 'admin', 'super_admin'],
  redirectTo = '/login',
  unauthorizedTo = '/unauthorized',
}: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        aria-busy="true"
        className="flex min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-primary)]"
      >
        <aside className="hidden w-64 shrink-0 border-r border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-6 lg:block">
          <div className="mb-8 flex items-center gap-3">
            <div className="h-9 w-9 animate-pulse rounded-[var(--radius-md)] bg-[var(--color-surface-elevated)]" />
            <div className="h-4 w-24 animate-pulse rounded bg-[var(--color-surface-elevated)]" />
          </div>
          <SkeletonLoader lines={7} />
        </aside>
        <div className="flex flex-1 flex-col">
          <header className="flex h-[var(--navbar-height)] items-center justify-between border-b border-[var(--color-border)] px-6">
            <div className="h-4 w-40 animate-pulse rounded bg-[var(--color-surface-elevated)]" />
            <LoadingSpinner size="sm" label="Verifying authenticated session..." />
          </header>
          <main className="space-y-6 p-6 lg:p-8">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
                >
                  <SkeletonLoader lines={3} />
                </div>
              ))}
            </div>
            <div className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <SkeletonLoader lines={5} />
            </div>
          </main>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to={redirectTo} replace state={{ from: location.pathname }} />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={unauthorizedTo} replace />;
  }

  return <>{children}</>;
}
