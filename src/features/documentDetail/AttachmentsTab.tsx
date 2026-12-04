import type { DocumentPush } from '../../api/types';
import { documentPushUrl, printableInvoiceUrl } from '../../api/documents';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatDateTime } from '../../lib/format';
import { formatBytes, pushLabel, senderText } from './documentView';

const LINK = 'text-sm underline';

// The SAP DRC messages for this invoice, and the printable invoice. View opens the message's XML in a new tab.
export function AttachmentsTab({
  documentId,
  companyId,
  pushes,
  loading,
  error,
  onRetry,
}: {
  documentId: string;
  companyId?: string;
  pushes: DocumentPush[] | null;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <a className={LINK} href={printableInvoiceUrl(documentId, companyId)} target="_blank" rel="noopener">
          Invoice (HTML, printable)
        </a>
        <a className={LINK} href={printableInvoiceUrl(documentId, companyId, true)}>
          Download invoice (.html)
        </a>
      </div>
      {loading && !pushes ? <Skeleton rows={3} /> : null}
      {error ? <ErrorState message="The attachments could not be loaded." onRetry={onRetry} /> : null}
      {pushes && pushes.length === 0 ? (
        <EmptyState title="SAP DRC has not sent any messages for this invoice yet." />
      ) : null}
      {pushes && pushes.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-900">
              <tr>
                <th className="px-3 py-2 font-medium">Received</th>
                <th className="px-3 py-2 font-medium">Attachment</th>
                <th className="px-3 py-2 font-medium">Sender</th>
                <th className="px-3 py-2 font-medium">Size</th>
                <th className="px-3 py-2 font-medium">Action</th>
                <th className="px-3 py-2 font-medium">Document type</th>
                <th className="px-3 py-2 font-medium">Files</th>
              </tr>
            </thead>
            <tbody>
              {pushes.map((push) => (
                <tr key={push.id} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">
                    {formatDateTime(push.receivedAt)}
                  </td>
                  <td className="px-3 py-2">{pushLabel(push.kind, push.sender)}</td>
                  <td className="px-3 py-2">{senderText(push.sender)}</td>
                  <td className="px-3 py-2 font-mono text-xs">{formatBytes(push.bytes)}</td>
                  <td className="px-3 py-2">{push.action ?? '—'}</td>
                  <td className="px-3 py-2">{push.documentType ?? '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <a
                      className={LINK}
                      href={documentPushUrl(documentId, push.id, companyId)}
                      target="_blank"
                      rel="noopener"
                    >
                      View
                    </a>{' '}
                    <a className={LINK} href={documentPushUrl(documentId, push.id, companyId, true)}>
                      Download
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
