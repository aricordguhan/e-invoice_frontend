import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  bulkDocuments,
  exportDocumentsUrl,
  listDocuments,
  type BulkAction,
  type DocumentFilters,
} from '../api/documents';
import type { DocumentListItem } from '../api/types';
import { Button } from '../components/ui/Button';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Input, Select, TextArea } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useAsync } from '../hooks/useAsync';
import { useSession } from '../state/useSession';
import { useToast } from '../state/useToast';

const BULK_LIMIT = 100;

const LABELS: Record<BulkAction, string> = {
  submit: 'Submit',
  revalidate: 'Revalidate',
  discard: 'Discard',
  cancel: 'Cancel at authority',
  fixes: 'Apply suggested fixes',
  check: 'Check status',
};

const EMPTY_FILTERS: DocumentFilters = {
  status: '',
  docType: '',
  source: '',
  q: '',
  from: '',
  to: '',
  batchId: '',
};

export function DocumentsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { companyId, hasRole } = useSession();
  // ?batchId= comes from the Ingest page ("Open in cockpit"): the list then shows that upload only.
  const [params] = useSearchParams();
  const [filters, setFilters] = useState<DocumentFilters>({
    ...EMPTY_FILTERS,
    batchId: params.get('batchId') ?? '',
  });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [reason, setReason] = useState('');
  const list = useAsync(
    () => listDocuments({ ...filters, page, pageSize: 25, companyId }),
    [JSON.stringify(filters), page, companyId],
  );
  const set = (key: keyof DocumentFilters) => (value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
    setSelected(new Set());
  };
  const rows = list.data?.items ?? [];
  const allOnPage = rows.length > 0 && rows.every((row) => selected.has(row.id));

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else if (next.size < BULK_LIMIT) next.add(id);
      return next;
    });
  }

  function togglePage() {
    setSelected(() => (allOnPage ? new Set() : new Set(rows.slice(0, BULK_LIMIT).map((row) => row.id))));
  }

  // One request for the selection; the answer says what happened to each document.
  async function run(action: BulkAction, why?: string) {
    setBusy(true);
    try {
      const res = await bulkDocuments(action, [...selected], why, companyId);
      const failed = res.results.filter((r) => !r.ok);
      const done = res.results.length - failed.length;
      const reasons = [...new Set(failed.map((r) => r.code ?? 'error'))].join(', ');
      toast(
        failed.length === 0
          ? `${LABELS[action]}: ${done} done.`
          : `${LABELS[action]}: ${done} done, ${failed.length} not done (${reasons}).`,
        failed.length === 0 ? 'success' : 'error',
      );
      setSelected(new Set());
      list.reload();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
      setDiscarding(false);
      setReason('');
    }
  }

  const COLUMNS: Column<DocumentListItem>[] = [
    {
      key: 'select',
      header: '',
      render: (d) => (
        <input
          type="checkbox"
          aria-label={`Select ${d.docNumber}`}
          checked={selected.has(d.id)}
          onClick={(event) => event.stopPropagation()}
          onChange={() => toggle(d.id)}
        />
      ),
    },
    { key: 'status', header: 'Status', render: (d) => <StatusBadge status={d.status} /> },
    { key: 'country', header: 'Country', render: (d) => d.country },
    { key: 'type', header: 'Type', render: (d) => (d.docType === 'creditNote' ? 'Credit note' : 'Invoice') },
    {
      key: 'docNumber',
      header: 'Document no.',
      render: (d) => <span className="font-mono">{d.docNumber}</span>,
    },
    {
      key: 'issue',
      header: 'Issue date',
      render: (d) => <span className="font-mono text-xs">{d.issueDate}</span>,
    },
    { key: 'buyer', header: 'Buyer', render: (d) => d.buyerName ?? '–' },
    {
      key: 'buyerTrn',
      header: 'Buyer tax ID',
      render: (d) => <span className="font-mono text-xs">{d.buyerTrn ?? '–'}</span>,
    },
    {
      key: 'net',
      header: 'Net',
      className: 'text-right',
      render: (d) => <span className="font-mono">{d.net ?? '–'}</span>,
    },
    {
      key: 'tax',
      header: 'Tax',
      className: 'text-right',
      render: (d) => <span className="font-mono">{d.tax ?? '–'}</span>,
    },
    {
      key: 'gross',
      header: 'Gross',
      className: 'text-right',
      render: (d) => (
        <span className="font-mono">
          {d.payable ?? '–'} {d.currency}
        </span>
      ),
    },
    { key: 'source', header: 'Source', render: (d) => <span className="text-xs">{d.sourceSystem}</span> },
    {
      key: 'issues',
      header: 'Issues',
      className: 'text-right',
      render: (d) => (d.issueCount ? <span className="text-amber-600">{d.issueCount}</span> : '–'),
    },
    {
      key: 'authorityRef',
      header: 'Authority ref.',
      render: (d) => <span className="font-mono text-xs">{d.authorityRef ?? '–'}</span>,
    },
    {
      key: 'updated',
      header: 'Updated',
      render: (d) => (
        <span className="font-mono text-xs">
          {d.updatedAt ? new Date(d.updatedAt).toLocaleString() : '–'}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Cockpit"
        busy={list.loading}
        subtitle={hasRole('user') ? 'Your documents' : 'Documents of the company'}
        actions={
          <a
            className="inline-flex items-center rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700"
            href={exportDocumentsUrl({ ...filters, companyId })}
            download="documents.csv"
          >
            Export CSV
          </a>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-6">
        <Select aria-label="Status" value={filters.status} onChange={(e) => set('status')(e.target.value)}>
          <option value="">All statuses</option>
          {[
            'VALIDATION_FAILED',
            'READY',
            'QUEUED',
            'SUBMITTED',
            'ACCEPTED',
            'REJECTED',
            'ERROR',
            'DISCARDED',
          ].map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ').toLowerCase()}
            </option>
          ))}
        </Select>
        <Select aria-label="Type" value={filters.docType} onChange={(e) => set('docType')(e.target.value)}>
          <option value="">All types</option>
          <option value="invoice">Invoice</option>
          <option value="creditNote">Credit note</option>
        </Select>
        <Select aria-label="Source" value={filters.source} onChange={(e) => set('source')(e.target.value)}>
          <option value="">Any source</option>
          <option value="user">Uploads</option>
          <option value="erp">ERP</option>
        </Select>
        <Input
          aria-label="From"
          type="date"
          value={filters.from}
          onChange={(e) => set('from')(e.target.value)}
        />
        <Input aria-label="To" type="date" value={filters.to} onChange={(e) => set('to')(e.target.value)} />
        <Input
          aria-label="Search"
          placeholder="Number or name"
          value={filters.q}
          onChange={(e) => set('q')(e.target.value)}
        />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <Button
          variant="ghost"
          onClick={() => {
            setFilters(EMPTY_FILTERS);
            setPage(1);
            setSelected(new Set());
          }}
        >
          Clear filters
        </Button>
        {filters.batchId ? (
          <span className="text-slate-500">Showing one upload (batch {filters.batchId})</span>
        ) : null}
      </div>

      {selected.size > 0 ? (
        <div
          role="toolbar"
          aria-label="Bulk actions"
          className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
        >
          <span className="text-sm">{selected.size} selected</span>
          <Button busy={busy} onClick={() => void run('submit')}>
            Submit
          </Button>
          <Button variant="secondary" busy={busy} onClick={() => void run('revalidate')}>
            Revalidate
          </Button>
          <Button variant="secondary" busy={busy} onClick={() => void run('fixes')}>
            Apply suggested fixes
          </Button>
          <Button variant="secondary" busy={busy} onClick={() => void run('check')}>
            Check status
          </Button>
          <Button variant="secondary" busy={busy} onClick={() => setDiscarding(true)}>
            Discard
          </Button>
          <Button variant="ghost" onClick={() => setSelected(new Set())}>
            Clear selection
          </Button>
        </div>
      ) : null}

      {list.loading && !list.data ? <Skeleton rows={6} /> : null}
      {list.error ? (
        <ErrorState
          message="The documents could not be loaded."
          code={(list.error as { code?: string }).code}
          onRetry={list.reload}
        />
      ) : null}
      {list.data && list.data.total === 0 ? <EmptyState title="No documents match these filters." /> : null}
      {list.data && list.data.total > 0 ? (
        <>
          <label className="mb-2 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              aria-label="Select all on this page"
              checked={allOnPage}
              onChange={togglePage}
            />
            Select all on this page
          </label>
          <DataTable columns={COLUMNS} rows={rows} onRowClick={(row) => navigate(`/documents/${row.id}`)} />
          <Pagination
            page={page}
            pageSize={25}
            total={list.data.total}
            onPage={(p) => {
              setPage(p);
              setSelected(new Set());
            }}
          />
        </>
      ) : null}

      <Modal open={discarding} title="Discard the selected documents?" onClose={() => setDiscarding(false)}>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
          They stay in the audit trail and cannot be sent afterwards.
        </p>
        <label className="mb-4 block text-sm">
          Reason
          <TextArea rows={3} className="mt-1" value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDiscarding(false)}>
            Cancel
          </Button>
          <Button variant="danger" busy={busy} onClick={() => void run('discard', reason)}>
            Discard
          </Button>
        </div>
      </Modal>
    </>
  );
}
