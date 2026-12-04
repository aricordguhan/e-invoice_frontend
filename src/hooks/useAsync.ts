import { useCallback, useEffect, useState, type DependencyList } from 'react';
import type { ApiError } from '../api/client';

export interface AsyncState<T> {
  data: T | null;
  error: ApiError | Error | null;
  loading: boolean;
  reload: () => void;
}

interface Result<T> {
  key: string;
  data: T | null;
  error: ApiError | Error | null;
}

// Loads again when the dependencies or the reload counter change. While a reload runs, the previous data stays
// on screen (loading is true). A slow older answer never overwrites a newer one.
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList): AsyncState<T> {
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  const key = `${JSON.stringify(deps)}#${tick}`;

  useEffect(() => {
    let current = true;
    load().then(
      (value) => {
        if (current) setResult({ key, data: value, error: null });
      },
      (err: unknown) => {
        if (current)
          setResult({ key, data: null, error: err instanceof Error ? err : new Error('Unknown error') });
      },
    );
    return () => {
      current = false;
    };
    // The caller decides what changes the data (deps plus the reload counter).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const reload = useCallback(() => setTick((value) => value + 1), []);
  const settled = result !== null && result.key === key;
  return {
    data: result?.data ?? null,
    error: settled ? result.error : null,
    loading: !settled,
    reload,
  };
}
