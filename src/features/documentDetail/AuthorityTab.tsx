import type { DocumentDetail } from '../../api/types';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { XmlView } from './XmlView';
import { IssueList } from './IssueList';
import { groupIssues } from './documentView';

// What the tax authority said: the verdict and the rules it cited (read only; the verdict locks the document).
export function AuthorityTab({
  doc,
  mlsXml,
  mlsLoading,
  mlsError,
  onRetryMls,
}: {
  doc: DocumentDetail;
  mlsXml: string | null;
  mlsLoading: boolean;
  mlsError: Error | null;
  onRetryMls: () => void;
}) {
  const rules = doc.ftaVerdict ? groupIssues(doc.validation).authority : [];
  const verdictText =
    doc.ftaVerdict === 'RE'
      ? 'Rejected (RE)'
      : doc.ftaVerdict === 'AP'
        ? 'Accepted (AP)'
        : `Accepted (${doc.ftaVerdict})`;
  return (
    <div className="space-y-4">
      {doc.ftaVerdict ? (
        <>
          <p className="text-sm">
            <span className="text-slate-500">MLS response code:</span>{' '}
            <span className="font-mono font-medium">{doc.ftaVerdict}</span> · {verdictText}
          </p>
          {rules.length === 0 ? (
            <EmptyState title="The tax authority gave no rule findings." />
          ) : (
            <IssueList issues={rules} locked />
          )}
        </>
      ) : (
        <EmptyState title="The tax authority has not given a verdict yet." />
      )}
      <section aria-label="Raw MLS">
        <h2 className="mb-2 text-sm font-semibold">Raw MLS (as received from SAP DRC)</h2>
        {mlsLoading && !mlsXml ? <Skeleton rows={4} /> : null}
        {mlsError ? <ErrorState message={mlsError.message} onRetry={onRetryMls} /> : null}
        {!mlsLoading && !mlsError && !mlsXml ? (
          <EmptyState title="No MLS message is stored for this document." />
        ) : null}
        {mlsXml ? <XmlView source={mlsXml} /> : null}
      </section>
    </div>
  );
}
