import { useState } from 'react';
import { Link } from 'react-router-dom';
import { listAudit } from '../api/reports';
import type { AuditRow } from '../api/types';
import { Button } from '../components/ui/Button';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Input, Select } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useAsync } from '../hooks/useAsync';
import { useSession } from '../state/useSession';

const ACTIONS = [
  'document.ingest',
  'document.edit',
  'document.fix',
  'document.submit',
  'document.status_change',
  'document.status_checked',
  'document.discard',
  'drc.push',
  'ingest.upload',
  'ingest.preview',
  'company.create',
  'user.create',
  'erp.create',
  'erp.update',
  'drc.settings_update',
];

const ACTOR_TYPES = [
  { value: 'user', label: 'People' },
  { value: 'erp', label: 'ERP systems' },
  { value: 'drc', label: 'SAP DRC / FTA' },
  { value: 'system', label: 'System' },
];

const OBJECT_ID = /^[a-f0-9]{24}$/i;

function DocumentCell({ row }: { row: AuditRow }) {
  if (row.target.type !== 'document' || !row.target.id) return <>–</>;
  const text = row.target.label ?? row.target.id;
  // Only a real document ID becomes a link; the detail page still checks access (404 outside scope).
  return OBJECT_ID.test(row.target.id) ? (
    <Link
      to={`/documents/${row.target.id}`}
      className="font-mono text-xs text-sky-700 underline dark:text-sky-300"
    >
      {text}
    </Link>
  ) : (
    <span className="font-mono text-xs">{text}</span>
  );
}

const COLUMNS: Column<AuditRow>[] = [
  {
    key: 'at',
    header: 'When',
    render: (a) => <span className="font-mono text-xs">{new Date(a.at).toLocaleString()}</span>,
  },
  { key: 'action', header: 'Action', render: (a) => <span className="font-mono text-xs">{a.action}</span> },
  {
    key: 'actor',
    header: 'Actor',
    render: (a) => (
      <span title={a.actor.id}>
        {a.actorLabel}
        {a.actor.type === 'user' || a.actor.type === 'erp' ? (
          <span className="ml-1 font-mono text-xs text-slate-500">{a.actor.id.slice(-6)}</span>
        ) : null}
      </span>
    ),
  },
  { key: 'document', header: 'Document', render: (a) => <DocumentCell row={a} /> },
  {
    key: 'status',
    header: 'Status change',
    render: (a) =>
      a.toStatus ? (
        <span className="font-mono text-xs">
          {a.fromStatus && a.fromStatus !== a.toStatus ? `${a.fromStatus} → ` : ''}
          {a.toStatus}
        </span>
      ) : (
        '–'
      ),
  },
  {
    key: 'target',
    header: 'Target',
    render: (a) => (a.target.type === 'document' ? '–' : (a.target.label ?? a.target.id ?? '–')),
  },
  {
    key: 'details',
    header: 'Details',
    render: (a) => <span className="font-mono text-xs">{summary(a.details)}</span>,
  },
];

const HIDDEN_DETAILS = new Set(['from', 'to', 'status']);

function summary(details: Record<string, unknown>): string {
  return Object.entries(details)
    .filter(
      ([key, value]) => !HIDDEN_DETAILS.has(key) && (typeof value === 'string' || typeof value === 'number'),
    )
    .map(([key, value]) => `${key}=${String(value)}`)
    .join(' · ');
}

const EMPTY = { action: '', from: '', to: '', documentId: '', actorType: '', actorId: '' };

// Append-only log. Admins and controllers see their company; users see their own documents.
export function AuditPage() {
  const { companyId } = useSession();
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const list = useAsync(
    () =>
      listAudit({
        ...filters,
        documentId: filters.documentId.trim(),
        actorId: filters.actorId.trim(),
        page,
        companyId,
      }),
    [filters, page, companyId],
  );

  function set(key: keyof typeof EMPTY, value: string) {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  }

  return (
    <>
      <PageHeader
        title="Audit trail"
        busy={list.loading}
        subtitle="Every action, with who did it and when."
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
        <Select aria-label="Action" value={filters.action} onChange={(e) => set('action', e.target.value)}>
          <option value="">All actions</option>
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Actor type"
          value={filters.actorType}
          onChange={(e) => set('actorType', e.target.value)}
        >
          <option value="">All actors</option>
          {ACTOR_TYPES.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </Select>
        <Input
          aria-label="Actor ID"
          placeholder="Actor ID"
          value={filters.actorId}
          onChange={(e) => set('actorId', e.target.value)}
        />
        <Input
          aria-label="Document ID"
          placeholder="Document ID"
          value={filters.documentId}
          onChange={(e) => set('documentId', e.target.value)}
        />
        <Input
          aria-label="From"
          type="date"
          value={filters.from}
          onChange={(e) => set('from', e.target.value)}
        />
        <Input aria-label="To" type="date" value={filters.to} onChange={(e) => set('to', e.target.value)} />
        <Button
          variant="secondary"
          onClick={() => {
            setFilters(EMPTY);
            setPage(1);
          }}
        >
          Clear filters
        </Button>
      </div>
      {list.loading && !list.data ? <Skeleton rows={6} /> : null}
      {list.error ? (
        <ErrorState message="The audit trail could not be loaded." onRetry={list.reload} />
      ) : null}
      {list.data && list.data.total === 0 ? <EmptyState title="No entries for these filters." /> : null}
      {list.data && list.data.total > 0 ? (
        <>
          <DataTable columns={COLUMNS} rows={list.data.items} />
          <Pagination page={page} pageSize={25} total={list.data.total} onPage={setPage} />
        </>
      ) : null}
    </>
  );
}
