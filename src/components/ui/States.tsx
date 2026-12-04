import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { Button } from './Button';

// Shown while a list or a page is loading for the first time: shimmering rows, announced as "Loading".
export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" aria-busy="true" className="space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <motion.div
          key={index}
          className="h-10 rounded-md bg-slate-200 dark:bg-slate-800"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.4, repeat: Infinity, delay: index * 0.1 }}
        />
      ))}
    </div>
  );
}

export function EmptyState({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
      <p className="font-medium">{title}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

// A failed load: says what failed, with the error code, and a Retry button that loads again.
export function ErrorState({
  message,
  code,
  onRetry,
}: {
  message: string;
  code?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm dark:border-red-800 dark:bg-red-950/40"
    >
      <p className="font-medium text-red-800 dark:text-red-200">{message}</p>
      {code ? (
        <p className="mt-1 font-mono text-xs text-red-700/80 dark:text-red-300/80">code: {code}</p>
      ) : null}
      {onRetry ? (
        <Button variant="secondary" className="mt-3" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}
