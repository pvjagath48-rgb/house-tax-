import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import type { UserRole } from '../../types/portal';
import { LoadingSpinner } from '../feedback/LoadingSpinner';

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
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg-primary)]">
        <LoadingSpinner size="lg" label="Verifying authenticated session..." />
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
