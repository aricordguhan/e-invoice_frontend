import type { DocumentDetail } from '../../api/types';
import { formatDateTime } from '../../lib/format';
import { IssueList } from './IssueList';
import { resultBox } from './documentView';

// On top of the Overview. Red or green, with the verdict or the reason; a final result says so.
export function ResultBox({ doc }: { doc: DocumentDetail }) {
  const box = resultBox(doc);
  if (!box) return null;
  const palette =
    box.tone === 'good'
      ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
      : 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200';
  return (
    <section role="status" aria-label="Result" className={`mb-4 rounded-lg border p-4 ${palette}`}>
      <p className="font-semibold">{box.title}</p>
      {doc.validation.length > 0 ? (
        <div className="mt-3">
          <IssueList issues={doc.validation} locked />
        </div>
      ) : null}
      {box.final ? (
        <p className="mt-3 text-xs">
          Final{doc.lockedAt ? ` since ${formatDateTime(doc.lockedAt)}` : ''}. The document is final here; a
          correction must be issued separately.
        </p>
      ) : null}
    </section>
  );
}
