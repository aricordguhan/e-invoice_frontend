import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listDocuments } from '../api/documents';
import type { DocumentListItem } from '../api/types';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Input, Select } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useAsync } from '../hooks/useAsync';
import { useSession } from '../state/useSession';

const COLUMNS: Column<DocumentListItem>[] = [
  { key: 'docNumber', header: 'Number', render: (d) => <span className="font-mono">{d.docNumber}</span> },
  { key: 'buyer', header: 'Buyer', render: (d) => d.buyerName ?? '–' },
  { key: 'issue', header: 'Issued', render: (d) => <span className="font-mono text-xs">{d.issueDate}</span> },
  {
    key: 'payable',
    header: 'Payable',
    className: 'text-right',
    render: (d) => (
      <span className="font-mono">
        {d.payable ?? '–'} {d.currency}
      </span>
    ),
  },
  { key: 'status', header: 'Status', render: (d) => <StatusBadge status={d.status} /> },
  {
    key: 'issues',
    header: 'Issues',
    className: 'text-right',
    render: (d) => (d.issueCount ? <span className="text-amber-600">{d.issueCount}</span> : '–'),
  },
];

export function DocumentsPage() {
  const navigate = useNavigate();
  const { companyId, hasRole } = useSession();
  const [filters, setFilters] = useState({ status: '', docType: '', source: '', q: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const list = useAsync(
    () => listDocuments({ ...filters, page, pageSize: 25, companyId }),
    [JSON.stringify(filters), page, companyId],
  );
  const set = (key: keyof typeof filters) => (value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title="Cockpit"
        busy={list.loading}
        subtitle={hasRole('user') ? 'Your documents' : 'Documents of the company'}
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
          <DataTable
            columns={COLUMNS}
            rows={list.data.items}
            onRowClick={(row) => navigate(`/documents/${row.id}`)}
          />
          <Pagination page={page} pageSize={25} total={list.data.total} onPage={setPage} />
        </>
      ) : null}
    </>
  );
}
