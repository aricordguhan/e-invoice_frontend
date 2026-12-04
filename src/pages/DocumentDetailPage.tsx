import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  applyFix,
  discardDocument,
  documentHistory,
  documentXml,
  getDocument,
  resubmitDocument,
  submitDocument,
} from '../api/documents';
import { API_V1 } from '../api/client';
import type { DocumentDetail } from '../api/types';
import { Button } from '../components/ui/Button';
import { TextArea } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { CodeBlock } from '../components/ui/Cards';
import { Tabs, TabPanel } from '../components/ui/Tabs';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useAsync } from '../hooks/useAsync';
import { useSession } from '../state/useSession';
import { useToast } from '../state/useToast';
import { ApiError } from '../api/client';

const POLL_MS = Number(import.meta.env.VITE_POLL_INTERVAL_MS) || 10000;
const IN_FLIGHT = ['QUEUED', 'SUBMITTED'];
const EDITABLE = ['VALIDATION_FAILED', 'READY'];

export function DocumentDetailPage() {
  const { id = '' } = useParams();
  const { companyId } = useSession();
  const toast = useToast();
  const [tab, setTab] = useState('validation');
  const [discarding, setDiscarding] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [fixing, setFixing] = useState<string | null>(null);
  const detail = useAsync(() => getDocument(id, companyId), [id, companyId]);
  const history = useAsync(
    () => (tab === 'history' ? documentHistory(id, companyId).then((r) => r.events) : Promise.resolve(null)),
    [id, companyId, tab],
  );
  const xml = useAsync(
    () => (tab === 'xml' ? documentXml(id, companyId) : Promise.resolve(null)),
    [id, companyId, tab],
  );

  // While the document is on its way to SAP DRC, refresh it on the interval (the status moves on its own).
  const status = detail.data?.status;
  useEffect(() => {
    if (!status || !IN_FLIGHT.includes(status)) return undefined;
    const timer = window.setInterval(detail.reload, POLL_MS);
    return () => window.clearInterval(timer);
  }, [status, detail.reload]);

  if (detail.error) {
    const notFound = detail.error instanceof ApiError && detail.error.status === 404;
    return notFound ? (
      <EmptyState
        title="Document not found."
        action={
          <Link className="underline" to="/documents">
            Back to the cockpit
          </Link>
        }
      />
    ) : (
      <ErrorState
        message="The document could not be loaded."
        code={(detail.error as ApiError).code}
        onRetry={detail.reload}
      />
    );
  }
  if (!detail.data) return <Skeleton rows={5} />;
  const doc = detail.data;

  async function act(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      toast(done, 'success');
      detail.reload();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const editable = EDITABLE.includes(doc.status) && !doc.lockedAt;
  return (
    <>
      <PageHeader
        title={`Invoice ${doc.docNumber}`}
        busy={detail.loading}
        subtitle={`${doc.buyer.name} · ${doc.issueDate ?? ''} · uuid ${doc.uuid}`}
        actions={
          <>
            {doc.status === 'READY' ? (
              <Button
                busy={busy}
                onClick={() => act(() => submitDocument(id, companyId), 'Queued for SAP DRC.')}
              >
                Submit
              </Button>
            ) : null}
            {doc.status === 'ERROR' ? (
              <Button busy={busy} onClick={() => act(() => resubmitDocument(id, companyId), 'Queued again.')}>
                Send again
              </Button>
            ) : null}
            {editable ? (
              <Link
                to={`/documents/${id}/edit`}
                className="inline-flex items-center rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700"
              >
                Edit
              </Link>
            ) : null}
            {!doc.lockedAt &&
            !IN_FLIGHT.includes(doc.status) &&
            doc.status !== 'DISCARDED' &&
            doc.status !== 'ACCEPTED' &&
            doc.status !== 'REJECTED' ? (
              <Button variant="secondary" onClick={() => setDiscarding(true)}>
                Discard
              </Button>
            ) : null}
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <StatusBadge status={doc.status} />
        {doc.lockedAt ? (
          <span role="status" className="rounded-md bg-slate-200 px-2 py-1 text-xs dark:bg-slate-800">
            Final: the tax authority has given its verdict{doc.ftaVerdict ? ` (${doc.ftaVerdict})` : ''}. This
            document cannot be changed.
          </span>
        ) : null}
        {IN_FLIGHT.includes(doc.status) ? (
          <span className="text-xs text-slate-500">Refreshing every {Math.round(POLL_MS / 1000)} s</span>
        ) : null}
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'validation', label: `Validation (${doc.validation.length})` },
          { id: 'history', label: 'History' },
          { id: 'xml', label: 'XML' },
        ]}
      />

      {tab === 'validation' ? (
        <TabPanel>
          <ValidationList
            doc={doc}
            locked={!editable}
            fixing={fixing}
            onFix={(fixId) => {
              setFixing(fixId);
              void act(() => applyFix(id, fixId, companyId), 'Fix applied.').finally(() => setFixing(null));
            }}
          />
        </TabPanel>
      ) : null}

      {tab === 'history' ? (
        <TabPanel>
          {history.loading && !history.data ? <Skeleton rows={3} /> : null}
          {history.error ? (
            <ErrorState message="The history could not be loaded." onRetry={history.reload} />
          ) : null}
          {history.data && history.data.length === 0 ? <EmptyState title="No history yet." /> : null}
          {history.data && history.data.length > 0 ? (
            <ol className="space-y-3 border-l border-slate-300 pl-4 dark:border-slate-700">
              {history.data.map((event, index) => (
                <li key={`${event.at}-${index}`} className="text-sm">
                  <p className="font-mono text-xs text-slate-500">{new Date(event.at).toLocaleString()}</p>
                  <p>
                    <span className="font-medium">{event.summary}</span>{' '}
                    <span className="text-slate-500">by {event.actor}</span>
                  </p>
                </li>
              ))}
            </ol>
          ) : null}
        </TabPanel>
      ) : null}

      {tab === 'xml' ? (
        <TabPanel>
          {xml.loading && !xml.data ? <Skeleton rows={4} /> : null}
          {xml.error ? (
            <ErrorState
              message={(xml.error as ApiError).message}
              code={(xml.error as ApiError).code}
              onRetry={xml.reload}
            />
          ) : null}
          {xml.data ? (
            <>
              <div className="mb-2 flex justify-end">
                <a
                  className="text-sm underline"
                  href={`${API_V1}/documents/${id}/xml${companyId ? `?companyId=${companyId}` : ''}`}
                  download={`${doc.docNumber}.xml`}
                >
                  Download XML
                </a>
              </div>
              <CodeBlock>{xml.data}</CodeBlock>
            </>
          ) : null}
        </TabPanel>
      ) : null}

      <Modal open={discarding} title="Discard this document?" onClose={() => setDiscarding(false)}>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
          It stays in the audit trail and cannot be sent afterwards.
        </p>
        <label className="mb-4 block text-sm">
          Reason
          <TextArea rows={3} className="mt-1" value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDiscarding(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            busy={busy}
            onClick={() =>
              void act(async () => {
                await discardDocument(id, reason, companyId);
                setDiscarding(false);
              }, 'Document discarded.')
            }
          >
            Discard
          </Button>
        </div>
      </Modal>
    </>
  );
}

function ValidationList({
  doc,
  locked,
  fixing,
  onFix,
}: {
  doc: DocumentDetail;
  locked: boolean;
  fixing: string | null;
  onFix: (fixId: string) => void;
}) {
  if (doc.validation.length === 0) {
    return <EmptyState title="No problems found. This document is ready to send." />;
  }
  return (
    <ul className="space-y-2">
      {doc.validation.map((issue, index) => (
        <li
          key={`${issue.ruleId}-${index}`}
          className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-slate-200 p-3 dark:border-slate-800"
        >
          <div>
            <p className="text-sm">
              <span
                className={
                  issue.severity === 'error'
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-amber-600 dark:text-amber-400'
                }
              >
                {issue.severity}
              </span>{' '}
              <span className="font-mono text-xs text-slate-500">{issue.ruleId}</span>
            </p>
            <p className="text-sm">{issue.message}</p>
            {issue.path ? <p className="font-mono text-xs text-slate-500">{issue.path}</p> : null}
          </div>
          {issue.fix && !locked ? (
            <Button variant="secondary" busy={fixing === issue.fix!.id} onClick={() => onFix(issue.fix!.id)}>
              {issue.fix.label}
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
