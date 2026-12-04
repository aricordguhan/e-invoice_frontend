import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as auth from '../api/auth';
import { listCompanies } from '../api/admin';
import type { Company, PublicUser, Role } from '../api/types';
import { SessionCtx, type SessionValue } from './sessionContext';

const PICK_KEY = 'ecm-company';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [picked, setPicked] = useState<string>(() => {
    try {
      return localStorage.getItem(PICK_KEY) ?? '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    let alive = true;
    auth.currentUser().then((found) => {
      if (!alive) return;
      setUser(found);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  // A super admin picks a company in the top bar; the list comes from the API.
  useEffect(() => {
    if (user?.role !== 'superadmin') return;
    listCompanies({ page: 1 })
      .then((page) => setCompanies(page.items))
      .catch(() => setCompanies([]));
  }, [user]);

  const setCompanyId = useCallback((id: string) => {
    setPicked(id);
    try {
      localStorage.setItem(PICK_KEY, id);
    } catch {
      // Storage blocked: the pick lasts for this page only.
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const found = await auth.login(email, password);
    setUser(found);
    return found;
  }, []);

  const logout = useCallback(async () => {
    try {
      await auth.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      loading,
      user,
      // Only a super admin's pick is sent; the API ignores it for everyone else.
      companyId: user?.role === 'superadmin' && picked ? picked : undefined,
      companies,
      setCompanyId,
      login,
      logout,
      hasRole: (...roles: Role[]) => Boolean(user && roles.includes(user.role)),
    }),
    [loading, user, picked, companies, setCompanyId, login, logout],
  );

  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}
