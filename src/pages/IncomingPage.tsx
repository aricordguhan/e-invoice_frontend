import { useState } from 'react';
import { getIncoming, listIncoming } from '../api/admin';
import type { IncomingRow } from '../api/types';
import { DataTable, type Column } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useAsync } from '../hooks/useAsync';
import { useSession } from '../state/useSession';

const COLUMNS: Column<IncomingRow>[] = [
  { key: 'number', header: 'Number', render: (r) => <span className="font-mono">{r.docNumber}</span> },
  { key: 'seller', header: 'From (supplier)', render: (r) => r.seller.name },
  { key: 'issue', header: 'Issued', render: (r) => <span className="font-mono text-xs">{r.issueDate}</span> },
  {
    key: 'received',
    header: 'Received',
    render: (r) => <span className="font-mono text-xs">{new Date(r.receivedAt).toLocaleString()}</span>,
  },
];

// Supplier invoices received through SAP DRC. Read only here.
export function IncomingPage() {
  const { companyId } = useSession();
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useAsync(() => listIncoming(companyId).then((r) => r.incoming), [companyId]);
  const detail = useAsync(
    () => (openId ? getIncoming(openId, companyId) : Promise.resolve(null)),
    [openId, companyId],
  );

  return (
    <>
      <PageHeader
        title="Incoming invoices"
        busy={list.loading}
        subtitle="Supplier invoices received through SAP DRC. They are never sent from here."
      />
      {list.loading && !list.data ? <Skeleton rows={4} /> : null}
      {list.error ? (
        <ErrorState message="The incoming invoices could not be loaded." onRetry={list.reload} />
      ) : null}
      {list.data && list.data.length === 0 ? <EmptyState title="No supplier invoices received yet." /> : null}
      {list.data && list.data.length > 0 ? (
        <DataTable columns={COLUMNS} rows={list.data} onRowClick={(row) => setOpenId(row.id)} />
      ) : null}
      {openId && detail.loading && !detail.data ? <Skeleton rows={1} /> : null}
      {detail.data ? (
        <section className="mt-6 space-y-2 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
          <h2 className="text-sm font-medium">
            {detail.data.docNumber} · {detail.data.seller.name} → {detail.data.buyer.name}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">Status: {detail.data.status}</p>
        </section>
      ) : null}
    </>
  );
}
