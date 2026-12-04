import type { DocumentDetail } from '../../api/types';
import { formatDate } from '../../lib/format';
import { ResultBox } from './ResultBox';
import { formatAmount, totalsRows } from './documentView';

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-100 py-2 text-sm last:border-0 dark:border-slate-800">
      <dt className="text-slate-500">{label}</dt>
      <dd className="break-all text-right font-mono text-xs leading-6">{value || '—'}</dd>
    </div>
  );
}

export function OverviewTab({ doc }: { doc: DocumentDetail }) {
  const rows = totalsRows(doc.totals);
  const channel = doc.ownerType === 'erp' ? 'ERP API' : 'File upload';
  return (
    <div>
      <ResultBox doc={doc} />
      <div className="grid gap-4 md:grid-cols-2">
        <section
          aria-label="Document"
          className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
        >
          <h2 className="mb-2 text-sm font-semibold">Document</h2>
          <dl>
            <Field label="Source system" value={doc.sourceSystem} />
            <Field label="Channel" value={channel} />
            <Field label="Source document" value={doc.docNumber} />
            <Field label="Document type" value={doc.docType === 'creditNote' ? 'Credit note' : 'Invoice'} />
            <Field label="Issue date" value={formatDate(doc.issueDate)} />
            <Field label="Due date" value={formatDate(doc.dueDate)} />
            <Field label="Currency" value={doc.currency} />
            <Field label="Created" value={formatDate(doc.createdAt)} />
          </dl>
        </section>
        <section aria-label="Totals" className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
          <h2 className="mb-2 text-sm font-semibold">Totals ({doc.currency})</h2>
          <dl>
            {rows.map((row) => (
              <div
                key={row.key}
                className="flex justify-between gap-4 border-b border-slate-100 py-2 text-sm last:border-0 dark:border-slate-800"
              >
                <dt className={row.bold ? 'font-semibold' : 'text-slate-500'}>{row.label}</dt>
                <dd className={`font-mono ${row.bold ? 'font-semibold' : ''}`}>
                  {formatAmount(row.value) ?? '—'}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
