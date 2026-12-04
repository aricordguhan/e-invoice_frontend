import type { HistoryEvent } from '../../api/types';
import { EmptyState } from '../../components/ui/States';
import { formatDateTime } from '../../lib/format';
import { attachmentRows } from './documentView';

// The SAP DRC messages for this invoice, newest last. Each message carries its own row.
export function AttachmentsTab({ events }: { events: HistoryEvent[] }) {
  const rows = attachmentRows(events);
  if (rows.length === 0) {
    return <EmptyState title="SAP DRC has not sent any messages for this invoice yet." />;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-900">
          <tr>
            <th className="px-3 py-2 font-medium">Received</th>
            <th className="px-3 py-2 font-medium">Attachment</th>
            <th className="px-3 py-2 font-medium">Detail</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row.at}-${index}`} className="border-t border-slate-200 dark:border-slate-800">
              <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{formatDateTime(row.at)}</td>
              <td className="px-3 py-2">{row.label}</td>
              <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{row.summary}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
