import type { HistoryEvent } from '../../api/types';
import { EmptyState } from '../../components/ui/States';
import { formatDateTime } from '../../lib/format';

// A timeline of audit entries and SAP DRC messages, oldest first. Each entry can show its raw record.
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
