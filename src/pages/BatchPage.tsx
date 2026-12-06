import { Link, useParams } from 'react-router-dom';
import { getBatch } from '../api/ingest';
import { listDocuments } from '../api/documents';
import type { DocumentListItem } from '../api/types';
import { DataTable, type Column } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useAsync } from '../hooks/useAsync';
import { useSession } from '../state/useSession';

// One upload: its header and the documents it created (the Cockpit list filtered by batchId).
export function BatchPage() {
  const { id = '' } = useParams();
  const { companyId } = useSession();

  const header = useAsync(() => getBatch(id, companyId).then((res) => res.batch), [id, companyId]);
  const documents = useAsync(
    () => listDocuments({ batchId: id, pageSize: 200, companyId }).then((page) => page.items),
    [id, companyId],
  );

  if (header.loading && !header.data) {
    return (
      <>
        <PageHeader title="Batch" />
        <Skeleton rows={4} />
      </>
    );
  }
  if (header.error || !header.data) {
    return (
      <>
        <PageHeader title="Batch" />
        <ErrorState message="This batch could not be loaded." onRetry={header.reload} />
      </>
    );
  }

  const batch = header.data;
  return (
    <>
      <PageHeader
        title={batch.fileName}
        subtitle={`Batch ${batch.id}`}
        actions={
          <Link className="text-sm underline" to={`/documents?batchId=${batch.id}`}>
            Open in cockpit
          </Link>
        }
      />

      <dl className="mb-8 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Format</dt>
          <dd className="font-mono">{batch.format.toUpperCase()}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Documents</dt>
          <dd className="font-mono">{batch.counts.total}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Valid</dt>
          <dd className="font-mono">{batch.counts.ready}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Failed</dt>
          <dd className="font-mono">{batch.counts.failed}</dd>
        </div>
      </dl>

      <h2 className="mb-3 text-sm font-medium">Documents in this batch</h2>
      {documents.loading && !documents.data ? <Skeleton rows={4} /> : null}
      {documents.error ? (
        <ErrorState message="The documents could not be loaded." onRetry={documents.reload} />
      ) : null}
      {documents.data && documents.data.length === 0 ? <EmptyState title="This batch has no documents." /> : null}
      {documents.data && documents.data.length > 0 ? (
        <DataTable columns={DOCUMENT_COLUMNS} rows={documents.data} />
      ) : null}
    </>
  );
}

const DOCUMENT_COLUMNS: Column<DocumentListItem>[] = [
  {
    key: 'number',
    header: 'Number',
    render: (d) => (
      <Link className="font-mono underline" to={`/documents/${d.id}`}>
        {d.docNumber}
      </Link>
    ),
  },
  { key: 'status', header: 'Status', render: (d) => <StatusBadge status={d.status} /> },
  { key: 'buyer', header: 'Buyer', render: (d) => d.buyerName ?? '–' },
  { key: 'payable', header: 'Payable', render: (d) => <span className="font-mono">{d.payable ?? '–'}</span> },
];
