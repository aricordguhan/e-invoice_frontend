import { useState } from 'react';
import { listAudit } from '../api/reports';
import type { AuditRow } from '../api/types';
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
  'document.discard',
  'drc.push',
  'ingest.upload',
  'ingest.preview',
  'company.create',
  'user.create',
  'erp.create',
  'drc.settings_update',
];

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
    render: (a) => `${a.actor.type}${a.actor.role ? ` (${a.actor.role})` : ''}`,
  },
  { key: 'target', header: 'Target', render: (a) => a.target.label ?? a.target.id ?? '–' },
  {
    key: 'details',
    header: 'Details',
    render: (a) => <span className="font-mono text-xs">{summary(a.details)}</span>,
  },
];

function summary(details: Record<string, unknown>): string {
  const parts = Object.entries(details)
    .filter(([, value]) => typeof value === 'string' || typeof value === 'number')
    .map(([key, value]) => `${key}=${String(value)}`);
  return parts.join(' · ');
}

// Append-only log. Admins and controllers see their company; users see their own documents.
export function AuditPage() {
  const { companyId } = useSession();
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const list = useAsync(
    () => listAudit({ action, from, to, page, companyId }),
    [action, from, to, page, companyId],
  );

  return (
    <>
      <PageHeader
        title="Audit trail"
        busy={list.loading}
        subtitle="Every action, with who did it and when."
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Select
          aria-label="Action"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All actions</option>
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </Select>
        <Input
          aria-label="From"
          type="date"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            setPage(1);
          }}
        />
        <Input
          aria-label="To"
          type="date"
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
            setPage(1);
          }}
        />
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
