import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSession } from '../../state/useSession';
import type { Role } from '../../api/types';
import { EmptyState } from '../ui/States';
import { FullPageLoader } from '../ui/FullPageLoader';
import { loginAddressFor } from '../../lib/returnTo';

// Every protected page waits for the session check, then needs a signed-in user.
// A visitor without one goes to sign-in and comes back to this page (see loginAddressFor).
export function RequireUser({ children }: { children: ReactNode }) {
  const { loading, user, endedBy } = useSession();
  const location = useLocation();
  if (loading) return <FullPageLoader />;
  if (!user) {
    const to = endedBy === 'logout' ? '/login' : loginAddressFor(`${location.pathname}${location.search}`);
    return <Navigate to={to} replace />;
  }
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
