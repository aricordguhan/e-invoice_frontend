import { useEffect, useState } from 'react';
import { getHealth } from '../api/client';

export type HealthState =
  { status: 'loading' } | { status: 'ok'; time: string } | { status: 'error'; message: string };

export function useHealth(): HealthState {
  const [state, setState] = useState<HealthState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    getHealth()
      .then((body) => {
        if (!cancelled) setState({ status: 'ok', time: body.time });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'The API could not be reached.';
        setState({ status: 'error', message });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
