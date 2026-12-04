import type { HistoryEvent } from '../../api/types';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/States';
import { formatDateTime } from '../../lib/format';

// A timeline of audit entries and SAP DRC messages, oldest first. A status change shows both ends.
export function HistoryTab({ events }: { events: HistoryEvent[] }) {
  if (events.length === 0) return <EmptyState title="No history yet." />;
  return (
    <ol className="space-y-3 border-l border-slate-300 pl-4 dark:border-slate-700">
      {events.map((event, index) => (
        <li key={`${event.at}-${index}`} className="text-sm">
          <p className="font-mono text-xs text-slate-500">{formatDateTime(event.at)}</p>
          <p>
            <span className="font-medium">{event.summary}</span>{' '}
            <span className="text-slate-500">by {event.actor}</span>
          </p>
          {event.fromStatus || event.toStatus ? (
            <p className="mt-1 flex items-center gap-2">
              {event.fromStatus ? (
                <StatusBadge status={event.fromStatus} />
              ) : (
                <span className="text-xs text-slate-500">new</span>
              )}
              <span aria-hidden="true">→</span>
              {event.toStatus ? <StatusBadge status={event.toStatus} /> : null}
            </p>
          ) : null}
          {event.reason ? (
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Reason: {event.reason}</p>
          ) : null}
          <details className="mt-1">
            <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
              Raw event
            </summary>
            <pre className="mt-1 overflow-auto rounded-md bg-slate-50 p-2 font-mono text-xs dark:bg-slate-900">
              {JSON.stringify(event, null, 2)}
            </pre>
          </details>
        </li>
      ))}
    </ol>
  );
}
