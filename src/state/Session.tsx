import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as auth from '../api/auth';
import { listCompanies } from '../api/admin';
import { keepSessionAlive, markAuthenticated, onSessionEnded, sessionAgeMs } from '../api/client';
import type { Company, PublicUser, Role } from '../api/types';
import { SessionCtx, type SessionValue, type SessionStatus } from './sessionContext';

const PICK_KEY = 'ecm-company';
const CHANNEL_NAME = 'ecm-auth';
// The access token lives 15 minutes: renew it at 13 minutes, checked once a minute and on focus.
const RENEW_AFTER_MS = 13 * 60 * 1000;
const CHECK_EVERY_MS = 60 * 1000;

// Sign-out in one tab signs out every tab. Sign-in in one tab loads the user in the others.
const channel: BroadcastChannel | null =
  typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL_NAME) : null;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [endedBy, setEndedBy] = useState<SessionValue['endedBy']>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [picked, setPicked] = useState<string>(() => {
    try {
      return localStorage.getItem(PICK_KEY) ?? '';
    } catch {
      return '';
    }
  });

  const signedIn = useCallback((found: PublicUser) => {
    markAuthenticated();
    setUser(found);
    setEndedBy(null);
    setStatus('authenticated');
  }, []);

  const signedOut = useCallback((reason: Exclude<SessionValue['endedBy'], null>) => {
    setUser(null);
    setEndedBy(reason);
    setStatus('unauthenticated');
  }, []);

  // First load: the app shows its loader until this answers.
  useEffect(() => {
    let alive = true;
    auth.currentUser().then((found) => {
      if (!alive) return;
      if (found) signedIn(found);
      else signedOut('expired');
    });
    return () => {
      alive = false;
    };
  }, [signedIn, signedOut]);

  // The API client reports when a refresh is refused (the session can no longer be renewed).
  useEffect(() => onSessionEnded(() => signedOut('expired')), [signedOut]);

  // Other tabs: sign-out ends this tab too; sign-in loads the user here.
  useEffect(() => {
    if (!channel) return undefined;
    const onMessage = (event: MessageEvent<string>) => {
      if (event.data === 'signed-out') signedOut('logout');
      if (event.data === 'signed-in') {
        void auth.currentUser().then((found) => {
          if (found) signedIn(found);
        });
      }
    };
    channel.addEventListener('message', onMessage);
    return () => channel.removeEventListener('message', onMessage);
  }, [signedIn, signedOut]);

  // Renew the access token before it expires, and after the tab was idle (on focus or when it becomes visible).
  useEffect(() => {
    if (status !== 'authenticated') return undefined;
    const renewIfDue = () => {
      if (sessionAgeMs() >= RENEW_AFTER_MS) void keepSessionAlive();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') renewIfDue();
    };
    const timer = window.setInterval(renewIfDue, CHECK_EVERY_MS);
    window.addEventListener('focus', renewIfDue);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', renewIfDue);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [status]);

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

  const login = useCallback(
    async (email: string, password: string) => {
      const found = await auth.login(email, password);
      signedIn(found);
      channel?.postMessage('signed-in');
      return found;
    },
    [signedIn],
  );

  const logout = useCallback(async () => {
    try {
      await auth.logout();
    } finally {
      signedOut('logout');
      channel?.postMessage('signed-out');
    }
  }, [signedOut]);

  const value = useMemo<SessionValue>(
    () => ({
      status,
      loading: status === 'loading',
      endedBy,
      user,
      // Only a super admin's pick is sent; the API ignores it for everyone else.
      companyId: user?.role === 'superadmin' && picked ? picked : undefined,
      companies,
      setCompanyId,
      login,
      logout,
      hasRole: (...roles: Role[]) => Boolean(user && roles.includes(user.role)),
    }),
    [status, endedBy, user, picked, companies, setCompanyId, login, logout],
  );

  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}
