import { createContext } from 'react';
import type { Company, PublicUser, Role } from '../api/types';

// The signed-in user, and for a super admin the company picked in the top bar.
export interface SessionValue {
  loading: boolean;
  user: PublicUser | null;
  companyId: string | undefined;
  companies: Company[];
  setCompanyId: (id: string) => void;
  login: (email: string, password: string) => Promise<PublicUser>;
  logout: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
}

export const SessionCtx = createContext<SessionValue | null>(null);
