import type { ReactNode } from 'react';
import { Spinner } from './Spinner';

// Title and actions. "busy" shows a spinner next to the title while the page refreshes its data.
export function PageHeader({
  title,
  actions,
  subtitle,
  busy = false,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  busy?: boolean;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
          {title}
          {busy ? <Spinner label="Refreshing" className="h-4 w-4" /> : null}
        </h1>
        {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex gap-2">{actions}</div> : null}
    </div>
  );
}
