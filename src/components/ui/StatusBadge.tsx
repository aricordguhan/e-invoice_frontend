import { motion } from 'framer-motion';

// Colour by meaning; the colour fades when a push changes the status.
const TONE: Record<string, string> = {
  READY: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
  QUEUED: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
  SUBMITTED: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200',
  ACCEPTED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
  REJECTED: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200',
  ERROR: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200',
  VALIDATION_FAILED: 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200',
  DISCARDED: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function StatusBadge({ status }: { status: string }) {
  const label = status.replace(/_/g, ' ').toLowerCase();
  return (
    <motion.span
      data-testid="status-badge"
      data-status={status}
      layout
      animate={{ opacity: [0.6, 1] }}
      transition={{ duration: 0.2 }}
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${TONE[status] ?? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}
    >
      {label}
    </motion.span>
  );
}
