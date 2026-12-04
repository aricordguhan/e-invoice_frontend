import type { DocumentDetail } from '../../api/types';
import { EmptyState } from '../../components/ui/States';
import { IssueList } from './IssueList';
import { groupIssues } from './documentView';

// What the tax authority said: the verdict and the rules it cited (read only; the verdict locks the document).
export function AuthorityTab({ doc }: { doc: DocumentDetail }) {
  if (!doc.ftaVerdict) {
    return <EmptyState title="The tax authority has not given a verdict yet." />;
  }
  const rules = groupIssues(doc.validation).authority;
  const verdictText =
    doc.ftaVerdict === 'RE'
      ? 'Rejected (RE)'
      : doc.ftaVerdict === 'AP'
        ? 'Accepted (AP)'
        : `Accepted (${doc.ftaVerdict})`;
  return (
    <div className="space-y-4">
      <p className="text-sm">
        <span className="text-slate-500">MLS response code:</span>{' '}
        <span className="font-mono font-medium">{doc.ftaVerdict}</span> · {verdictText}
      </p>
      {rules.length === 0 ? (
        <EmptyState title="The tax authority gave no rule findings." />
      ) : (
        <IssueList issues={rules} locked />
      )}
    </div>
  );
}
