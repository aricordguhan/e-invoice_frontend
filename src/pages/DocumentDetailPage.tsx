import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  applyFix,
  discardDocument,
  documentHistory,
  documentXml,
  documentMlsXml,
  cancelDocument,
  checkDocumentStatus,
  listDocumentPushes,
  revalidateDocument,
  getDocument,
  resubmitDocument,
  submitDocument,
} from '../api/documents';
import { ApiError } from '../api/client';
import { Button } from '../components/ui/Button';
import { TextArea } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Tabs, TabPanel } from '../components/ui/Tabs';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useAsync } from '../hooks/useAsync';
import { useSession } from '../state/useSession';
import { useToast } from '../state/useToast';
import { AttachmentsTab } from '../features/documentDetail/AttachmentsTab';
import { AuthorityTab } from '../features/documentDetail/AuthorityTab';
import { HistoryTab } from '../features/documentDetail/HistoryTab';
import { OverviewTab } from '../features/documentDetail/OverviewTab';
import { PayloadTab } from '../features/documentDetail/PayloadTab';
import { ValidationTab } from '../features/documentDetail/ValidationTab';

const POLL_MS = Number(import.meta.env.VITE_POLL_INTERVAL_MS) || 10000;
const IN_FLIGHT = ['QUEUED', 'SUBMITTED'];
// ERROR (the send failed) and REJECTED by SAP DRC can be corrected and sent again; an FTA verdict locks the document.
const EDITABLE = ['VALIDATION_FAILED', 'READY', 'ERROR', 'REJECTED'];

export function DocumentDetailPage() {
  const { id = '' } = useParams();
  const { companyId } = useSession();
  const toast = useToast();
  const [tab, setTab] = useState('overview');
  const [discarding, setDiscarding] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [fixing, setFixing] = useState<string | null>(null);
  const detail = useAsync(() => getDocument(id, companyId), [id, companyId]);
  // The history is loaded up front, so the tab can show its count.
  const history = useAsync(() => documentHistory(id, companyId).then((r) => r.events), [id, companyId]);
  const pushes = useAsync(
    () =>
      tab === 'attachments' ? listDocumentPushes(id, companyId).then((r) => r.pushes) : Promise.resolve(null),
    [id, companyId, tab],
  );
  const xml = useAsync(
    () => (tab === 'payload' ? documentXml(id, companyId) : Promise.resolve(null)),
    [id, companyId, tab],
  );

  const mls = useAsync(
    () => (tab === 'authority' ? documentMlsXml(id, companyId) : Promise.resolve(null)),
    [id, companyId, tab],
  );

  // While the document is on its way to SAP DRC, refresh it on the interval (the status moves on its own).
  const status = detail.data?.status;
  useEffect(() => {
    if (!status || !IN_FLIGHT.includes(status)) return undefined;
    const timer = window.setInterval(() => {
      detail.reload();
      history.reload();
    }, POLL_MS);
    return () => window.clearInterval(timer);
    // The reload functions are stable; only the status decides when the timer runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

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
      history.reload();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  // What this app knows about the document; SAP DRC is not polled (the result arrives by push).
  async function checkStatus() {
    setBusy(true);
    try {
      const res = await checkDocumentStatus(id, companyId);
      toast(`${res.status.replace(/_/g, ' ').toLowerCase()}: ${res.note}`, 'success');
      detail.reload();
      history.reload();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  // The UAE does not allow cancellation (old app): the server answers 409 with the credit-note message; nothing changes.
  async function cancelAtAuthority() {
    setBusy(true);
    try {
      await cancelDocument(id, companyId);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const editable = EDITABLE.includes(doc.status) && !doc.lockedAt && !doc.ftaVerdict;
  const finalDocument = Boolean(doc.lockedAt || doc.ftaVerdict);
  const historyCount = history.data ? String(history.data.length) : '…';
  const title = doc.docType === 'creditNote' ? `Credit note ${doc.docNumber}` : `Invoice ${doc.docNumber}`;

  return (
    <>
      <PageHeader
        title={title}
        busy={detail.loading}
        subtitle={`${doc.edocId ? `${doc.edocId} · ` : ''}United Arab Emirates (AE) · Peppol PINT AE (5-corner, via ASP)`}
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
            <Button
              variant="secondary"
              busy={busy}
              disabled={finalDocument || IN_FLIGHT.includes(doc.status) || doc.status === 'DISCARDED'}
              onClick={() => act(() => revalidateDocument(id, companyId), 'Revalidated.')}
            >
              Revalidate
            </Button>
            {/* Old app: Check status is offered only while the document is SUBMITTED. */}
            {doc.status === 'SUBMITTED' ? (
              <Button variant="secondary" busy={busy} onClick={() => void checkStatus()}>
                Check status
              </Button>
            ) : null}
            {/* UAE: cancellation is not allowed; the button shows the credit-note message and changes nothing. */}
            <Button variant="secondary" busy={busy} onClick={() => void cancelAtAuthority()}>
              Cancel at authority
            </Button>
            {!finalDocument &&
            !IN_FLIGHT.includes(doc.status) &&
            doc.status !== 'DISCARDED' &&
            doc.status !== 'ACCEPTED' &&
            doc.status !== 'REJECTED' ? (
              <Button variant="secondary" onClick={() => setDiscarding(true)}>
                Discard
              </Button>
            ) : null}
            <Link
              to="/documents"
              className="inline-flex items-center rounded-md px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Close
            </Link>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <StatusBadge status={doc.status} />
        {finalDocument ? (
          <span role="status" className="rounded-md bg-slate-200 px-2 py-1 text-xs dark:bg-slate-800">
            Final: the tax authority has given its verdict{doc.ftaVerdict ? ` (${doc.ftaVerdict})` : ''}. This
            document cannot be changed.
          </span>
        ) : null}
        {!editable && !finalDocument ? (
          <span className="text-xs text-slate-500">
            {IN_FLIGHT.includes(doc.status)
              ? 'Sent to SAP DRC: it cannot be changed until SAP DRC answers.'
              : doc.status === 'DISCARDED'
                ? 'Discarded: it cannot be changed or sent.'
                : 'This document cannot be changed in its current status.'}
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
          { id: 'overview', label: 'Overview' },
          { id: 'validation', label: `Validation (${doc.validation.length})` },
          { id: 'payload', label: 'Payload' },
          { id: 'authority', label: 'Authority response' },
          { id: 'attachments', label: 'Attachments' },
          { id: 'history', label: `History (${historyCount})` },
        ]}
      />

      {tab === 'overview' ? (
        <TabPanel>
          <OverviewTab doc={doc} />
        </TabPanel>
      ) : null}

      {tab === 'validation' ? (
        <TabPanel>
          <ValidationTab
            issues={doc.validation}
            locked={!editable}
            fixing={fixing}
            onFix={(fixId) => {
              setFixing(fixId);
              void act(() => applyFix(id, fixId, companyId), 'Fix applied.').finally(() => setFixing(null));
            }}
          />
        </TabPanel>
      ) : null}

      {tab === 'payload' ? (
        <TabPanel>
          <PayloadTab
            docNumber={doc.docNumber}
            companyId={companyId}
            documentId={id}
            xml={xml.data}
            error={xml.error}
            loading={xml.loading}
            onRetry={xml.reload}
            onToast={toast}
          />
        </TabPanel>
      ) : null}

      {tab === 'authority' ? (
        <TabPanel>
          <AuthorityTab
            doc={doc}
            mlsXml={mls.data ?? null}
            mlsLoading={mls.loading}
            mlsError={mls.error}
            onRetryMls={mls.reload}
          />
        </TabPanel>
      ) : null}

      {tab === 'attachments' ? (
        <TabPanel>
          <AttachmentsTab
            documentId={id}
            companyId={companyId}
            pushes={pushes.data}
            loading={pushes.loading}
            error={pushes.error}
            onRetry={pushes.reload}
          />
        </TabPanel>
      ) : null}

      {tab === 'history' ? (
        <TabPanel>
          {history.loading && !history.data ? <Skeleton rows={3} /> : null}
          {history.error ? (
            <ErrorState message="The history could not be loaded." onRetry={history.reload} />
          ) : null}
          {history.data ? <HistoryTab events={history.data} /> : null}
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
