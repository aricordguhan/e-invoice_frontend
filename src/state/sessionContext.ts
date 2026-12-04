import { createContext } from 'react';
import type { Company, PublicUser, Role } from '../api/types';

export type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated';

// The signed-in user, and for a super admin the company picked in the top bar.
// endedBy says why the visitor is signed out: the session expired (or was never there), or someone signed out.
export interface SessionValue {
  status: SessionStatus;
  loading: boolean;
  endedBy: 'expired' | 'logout' | null;
  user: PublicUser | null;
  companyId: string | undefined;
  companies: Company[];
  setCompanyId: (id: string) => void;
  login: (email: string, password: string) => Promise<PublicUser>;
  logout: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
}

export const SessionCtx = createContext<SessionValue | null>(null);
