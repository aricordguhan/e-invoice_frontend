import { useContext } from 'react';
import { SessionCtx, type SessionValue } from './sessionContext';

export function useSession(): SessionValue {
  const value = useContext(SessionCtx);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
