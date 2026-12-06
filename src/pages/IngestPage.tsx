import { useState } from 'react';
import { ApiError } from '../api/client';
import { listBatches, previewFile, templateUrl, uploadFile } from '../api/ingest';
import type { IngestOptions, PreviewResult, UploadResult } from '../api/types';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { DataTable, type Column } from '../components/ui/DataTable';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useAsync } from '../hooks/useAsync';
import { groupErrors, rowSummary } from '../lib/ingestErrors';
import { useSession } from '../state/useSession';
import { FORMAT_BY_EXTENSION, localProblem } from '../lib/upload';
import { useToast } from '../state/useToast';
import type { Batch } from '../api/types';
import { Link } from 'react-router-dom';

const FORMATS = FORMAT_BY_EXTENSION;
const STEPS = ['Select file', 'Pre-check', 'Import'];

export function IngestPage() {
  const { companyId, hasRole, user } = useSession();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [options, setOptions] = useState<IngestOptions>({
    format: 'csv',
    duplicates: 'skip',
    skipInvalid: false,
    submitValid: false,
  });
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [busy, setBusy] = useState(false);
  const batches = useAsync(() => listBatches(1, companyId).then((page) => page.items), [companyId, result]);

  // A super admin must pick a company first (PLAN: uploads belong to one company).
  if (hasRole('superadmin') && !companyId) {
    return (
      <>
        <PageHeader title="Ingest" />
        <EmptyState title="Pick a company in the top bar before you upload." />
      </>
    );
  }

  function choose(next: File | null) {
    setResult(null);
    setPreview(null);
    setStep(0);
    if (!next) {
      setFile(null);
      setProblem(null);
      return;
    }
    const issue = localProblem(next);
    setProblem(issue);
    setFile(issue ? null : next);
    const extension = next.name.split('.').pop()?.toLowerCase() ?? '';
    const format = FORMATS[extension];
    if (format) setOptions((current) => ({ ...current, format }));
  }

  async function check() {
    if (!file) return;
    setBusy(true);
    try {
      setPreview(await previewFile(file, options, companyId));
      setStep(1);
    } catch (err) {
      setProblem(err instanceof ApiError ? err.message : 'The file could not be checked.');
    } finally {
      setBusy(false);
    }
  }

  async function importNow() {
    if (!file || !preview) return;
    setBusy(true);
    try {
      const done = await uploadFile(file, options, preview.fileSha256, companyId);
      setResult(done);
      setStep(2);
      toast(`Imported ${done.documents.length} document(s).`, 'success');
    } catch (err) {
      // 409 means the file changed after the check; the user checks again.
      toast(err instanceof ApiError ? err.message : 'The import failed. Nothing was saved.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Ingest" subtitle={`Signed in as ${user?.fullName ?? ''}`} />
      <ol className="mb-6 flex gap-2 text-sm" aria-label="Steps">
        {STEPS.map((label, index) => (
          <li
            key={label}
            aria-current={index === step ? 'step' : undefined}
            className={`rounded-full px-3 py-1 ${index <= step ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'bg-slate-200 dark:bg-slate-800'}`}
          >
            {index + 1}. {label}
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <section className="space-y-4 rounded-lg border border-slate-200 p-5 dark:border-slate-800">
          <label className="block text-sm font-medium" htmlFor="file">
            Invoice file (JSON, CSV, UBL XML or Excel .xlsx, up to 10 MB)
          </label>
          <input
            id="file"
            type="file"
            accept=".json,.csv,.xml,.xlsx"
            onChange={(e) => choose(e.target.files?.[0] ?? null)}
            className="block text-sm"
          />
          {problem ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {problem}
            </p>
          ) : null}
          {file ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {file.name} · {(file.size / 1024).toFixed(1)} KB
            </p>
          ) : null}
          <div className="max-w-sm space-y-1">
            <label className="block text-sm font-medium" htmlFor="sourceSystem">
              Source system (optional)
            </label>
            <Input
              id="sourceSystem"
              value={options.sourceSystem ?? ''}
              maxLength={60}
              pattern="[A-Za-z0-9._\-]+"
              placeholder="e.g. SAP-S4.PRD"
              onChange={(e) => setOptions((current) => ({ ...current, sourceSystem: e.target.value }))}
            />
            <p className="text-xs text-slate-500">
              Letters, digits, dot, dash and underscore. Left empty, the source is upload:&lt;format&gt;.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="text-slate-500">Need a starting point:</span>
            <a className="underline" href={templateUrl('csv')}>
              CSV template
            </a>
            <a className="underline" href={templateUrl('xlsx')}>
              Excel template
            </a>
            <a className="underline" href={templateUrl('json')}>
              JSON sample
            </a>
            <a className="underline" href={templateUrl('xml')}>
              XML sample
            </a>
          </div>
          <Button busy={busy} disabled={!file} onClick={() => void check()}>
            Check file
          </Button>
        </section>
      ) : null}

      {step === 1 && preview ? (
        <Precheck
          preview={preview}
          options={options}
          setOptions={setOptions}
          busy={busy}
          onBack={() => setStep(0)}
          onRecheck={() => void check()}
          onImport={() => void importNow()}
        />
      ) : null}

      {step === 2 && result ? (
        <section className="space-y-3 rounded-lg border border-emerald-300 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/40">
          <h2 className="font-medium">Imported</h2>
          <p className="text-sm">
            Ready: {result.batch.counts.ready} · Will fail checks: {result.batch.counts.failed} · Replaced:{' '}
            {result.batch.counts.replaced} · Duplicates left out: {result.batch.counts.duplicates}
          </p>
          <Link className="text-sm underline" to="/documents">
            Open the cockpit
          </Link>
          <div>
            <Button
              variant="secondary"
              onClick={() => {
                setStep(0);
                setFile(null);
                setResult(null);
              }}
            >
              Import another file
            </Button>
          </div>
        </section>
      ) : null}

      <h2 className="mb-3 mt-10 text-sm font-medium">Recent imports</h2>
      {batches.loading && !batches.data ? <Skeleton rows={3} /> : null}
      {batches.error ? (
        <ErrorState message="The imports could not be loaded." onRetry={batches.reload} />
      ) : null}
      {batches.data && batches.data.length === 0 ? <EmptyState title="No imports yet." /> : null}
      {batches.data && batches.data.length > 0 ? (
        <DataTable columns={BATCH_COLUMNS} rows={batches.data} />
      ) : null}
    </>
  );
}

const BATCH_COLUMNS: Column<Batch>[] = [
  {
    key: 'batch',
    header: 'Batch',
    render: (b) => (
      <Link className="font-mono text-xs underline" to={`/batches/${b.id}`}>
        {b.id.slice(-8)}
      </Link>
    ),
  },
  { key: 'source', header: 'Source', render: (b) => b.sourceSystem ?? '–' },
  { key: 'file', header: 'File', render: (b) => b.fileName },
  { key: 'format', header: 'Format', render: (b) => b.format.toUpperCase() },
  { key: 'documents', header: 'Documents', render: (b) => <span className="font-mono">{b.counts.total}</span> },
  { key: 'valid', header: 'Valid', render: (b) => <span className="font-mono">{b.counts.ready}</span> },
  { key: 'failed', header: 'Failed', render: (b) => <span className="font-mono">{b.counts.failed}</span> },
  { key: 'by', header: 'By', render: (b) => b.createdBy ?? '–' },
  {
    key: 'at',
    header: 'At',
    render: (b) => <span className="font-mono text-xs">{new Date(b.createdAt).toLocaleString()}</span>,
  },
];

function Precheck({
  preview,
  options,
  setOptions,
  busy,
  onBack,
  onRecheck,
  onImport,
}: {
  preview: PreviewResult;
  options: IngestOptions;
  setOptions: (next: IngestOptions) => void;
  busy: boolean;
  onBack: () => void;
  onRecheck: () => void;
  onImport: () => void;
}) {
  const s = preview.summary;
  const blocked = preview.fileErrors.length > 0;
  const groups = groupErrors(preview.fileErrors, preview.invoices);
  return (
    <section className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card label="Ready" value={s.ready} tone="good" />
        <Card label="Will fail checks" value={s.failed} tone="warn" />
        <Card label="Will replace" value={s.replace} />
        <Card label="Blocked duplicates" value={s.blocked} tone="bad" />
      </div>

      {preview.fileWarnings && preview.fileWarnings.length > 0 ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{preview.fileWarnings.join(' ')}</p>
      ) : null}

      {blocked || groups.rows.length > 0 || groups.headerIssues.length > 0 ? (
        <div role="alert" className="space-y-3">
          <p className="text-sm font-medium text-red-700 dark:text-red-400">
            The file has errors. Nothing will be imported until they are fixed.
          </p>
          {groups.rows.length > 0 ? (
            <p className="text-sm font-medium">{rowSummary(groups.rows.length)}</p>
          ) : null}
          {groups.rows.map((group) => (
            <div key={group.row} className="rounded-lg border border-red-200 p-3 dark:border-red-900">
              <p className="mb-1 font-mono text-xs text-slate-600 dark:text-slate-400">Row {group.row}</p>
              <ul className="space-y-1 text-sm">
                {group.issues.map((issue, index) => (
                  <li key={index}>
                    <span className="font-mono text-xs">{issue.column}</span>: {issue.message}
                    {issue.fix ? (
                      <span className="text-slate-600 dark:text-slate-400"> {issue.fix}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {groups.headerIssues.length > 0 ? (
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-600 dark:text-slate-400">Show details</summary>
              <ul className="mt-2 space-y-1">
                {groups.headerIssues.map((error, index) => (
                  <li key={index}>
                    {error.column ? <span className="font-mono text-xs">{error.column}</span> : null}
                    {error.column ? ': ' : null}
                    {error.message}
                    {error.fix ? (
                      <span className="text-slate-600 dark:text-slate-400"> {error.fix}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      ) : null}

      {!blocked && preview.invoices.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left dark:bg-slate-900">
              <tr>
                <th className="px-3 py-2">Number</th>
                <th className="px-3 py-2">Buyer</th>
                <th className="px-3 py-2">Total</th>
                <th className="px-3 py-2">Outcome</th>
                <th className="px-3 py-2">Checks</th>
              </tr>
            </thead>
            <tbody>
              {preview.invoices.map((invoice) => (
                <tr key={invoice.index} className="border-t border-slate-100 align-top dark:border-slate-800">
                  <td className="px-3 py-2 font-mono">{invoice.docNumber}</td>
                  <td className="px-3 py-2">{invoice.buyerName || '–'}</td>
                  <td className="px-3 py-2 font-mono">{invoice.total || '–'}</td>
                  <td className="px-3 py-2">{invoice.outcome.replace(/_/g, ' ')}</td>
                  <td className="px-3 py-2 text-xs">
                    {invoice.issues.length === 0
                      ? 'none'
                      : invoice.issues.map((i) => `${i.ruleId}: ${i.message}`).join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="grid gap-3 md:grid-cols-4">
        <label className="text-sm">
          Duplicates
          <Select
            className="mt-1"
            value={options.duplicates}
            onChange={(e) => setOptions({ ...options, duplicates: e.target.value as 'skip' | 'replace' })}
          >
            <option value="skip">Skip (keep the existing one)</option>
            <option value="replace">Replace (before it is sent)</option>
          </Select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={options.skipInvalid}
            onChange={(e) => setOptions({ ...options, skipInvalid: e.target.checked })}
          />
          Skip invalid invoices
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={options.submitValid}
            onChange={(e) => setOptions({ ...options, submitValid: e.target.checked })}
          />
          Send ready invoices to SAP DRC now
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button variant="secondary" busy={busy} onClick={onRecheck}>
          Check again
        </Button>
        <Button busy={busy} disabled={blocked || preview.invoices.length === 0} onClick={onImport}>
          Import
        </Button>
      </div>
    </section>
  );
}

function Card({ label, value, tone }: { label: string; value: number; tone?: 'good' | 'warn' | 'bad' }) {
  const color =
    tone === 'bad'
      ? 'text-red-600'
      : tone === 'warn'
        ? 'text-amber-600'
        : tone === 'good'
          ? 'text-emerald-600'
          : '';
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 font-mono text-2xl font-semibold ${color}`}>{value}</p>
    </div>
  );
}
