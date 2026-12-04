import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSession } from '../../state/useSession';
import type { Role } from '../../api/types';
import { Skeleton, EmptyState } from '../ui/States';

// Signed-out visitors go to the login page; the API still checks every request.
export function RequireUser({ children }: { children: ReactNode }) {
  const { loading, user } = useSession();
  const location = useLocation();
  if (loading) return <Skeleton rows={3} />;
  if (!user) return <Navigate to="/login" replace />;
  // A temporary password can only be changed; the server refuses every other request as well.
  if (user.mustChangePassword && location.pathname !== '/account/password') {
    return <Navigate to="/account/password" replace />;
  }
  return <>{children}</>;
}

// Hides a page from roles that may not see it. The menu hides it too; the API is what enforces it.
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { hasRole } = useSession();
  if (!hasRole(...roles)) {
    return <EmptyState title="Your role cannot open this page." />;
  }
  return <>{children}</>;
}
