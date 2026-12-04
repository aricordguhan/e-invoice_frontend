import { useCallback, useState } from 'react';

// Tracks one action at a time per row or button: "pending" is the key of the running action, so only that
// button shows a spinner and is disabled. Returns the action's result; errors go to the caller.
export function useAction(): {
  pending: string | null;
  run: <T>(key: string, action: () => Promise<T>) => Promise<T>;
} {
  const [pending, setPending] = useState<string | null>(null);
  const run = useCallback(async <T>(key: string, action: () => Promise<T>): Promise<T> => {
    setPending(key);
    try {
      return await action();
    } finally {
      setPending(null);
    }
  }, []);
  return { pending, run };
}
