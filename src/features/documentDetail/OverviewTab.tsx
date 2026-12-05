import type { DocumentDetail } from '../../api/types';
import { formatDate, formatDateTime } from '../../lib/format';
import { LinesTable } from './LinesTable';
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

const LABELS: Record<string, string> = { net: 'Net', tax: 'Tax', gross: 'Gross', payable: 'Payable' };

// Declared by the ERP against calculated from the lines. A difference is shown in red, exact to the fil.
function ComparisonBlock({ doc }: { doc: DocumentDetail }) {
  if (!doc.declaredTotals) return null;
  return (
    <section
      aria-label="Declared by ERP"
      className="mt-4 rounded-lg border border-slate-200 p-4 dark:border-slate-800"
    >
      <h2 className="mb-2 text-sm font-semibold">Declared by ERP</h2>
      <dl>
        {doc.totalsComparison.map((row) => {
          const differs = row.match === false;
          return (
            <div
              key={row.key}
              className="flex justify-between gap-4 border-b border-slate-100 py-2 text-sm last:border-0 dark:border-slate-800"
            >
              <dt className="text-slate-500">{LABELS[row.key]}</dt>
              <dd className={`font-mono ${differs ? 'font-semibold text-red-600 dark:text-red-400' : ''}`}>
                {formatAmount(row.declared) ?? '—'}
                {differs ? ` (calculated ${formatAmount(row.calculated) ?? '—'})` : ''}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

export function OverviewTab({ doc }: { doc: DocumentDetail }) {
  const rows = totalsRows(doc.totals);
  const channel = doc.ownerType === 'erp' ? 'ERP API' : 'File upload';
  const finalDate = doc.lockedAt ? formatDateTime(doc.lockedAt) : null;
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
            <Field label="Customization ID" value={doc.customizationId} />
            <Field label="Profile ID" value={doc.profileId} />
            <Field label="Batch" value={doc.batchId} />
            <Field
              label="Submitted"
              value={doc.submission.submittedAt ? formatDateTime(doc.submission.submittedAt) : null}
            />
            <Field label="Attempts" value={String(doc.submission.attempts)} />
            <Field label="Final since" value={finalDate} />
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
          <ComparisonBlock doc={doc} />
        </section>
      </div>
      <LinesTable lines={doc.lines} />
    </div>
  );
}
