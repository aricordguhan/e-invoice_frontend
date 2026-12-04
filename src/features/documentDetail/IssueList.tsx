import type { ValidationIssue } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { ruleLabel } from './documentView';

// One row per rule: the rule ID, the severity, the full message and the XPath location (monospace, wrapped).
export function IssueList({
  issues,
  locked,
  fixing,
  onFix,
}: {
  issues: ValidationIssue[];
  locked: boolean;
  fixing?: string | null;
  onFix?: (fixId: string) => void;
}) {
  return (
    <ul className="space-y-2">
      {issues.map((issue, index) => (
        <li
          key={`${issue.ruleId}-${index}`}
          className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-slate-200 p-3 dark:border-slate-800"
        >
          <div className="min-w-0 flex-1">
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
              <span className="font-mono text-xs text-slate-500">{ruleLabel(issue.ruleId)}</span>
            </p>
            <p className="text-sm">{issue.message}</p>
            {issue.path ? (
              <p className="mt-1 break-all whitespace-pre-wrap font-mono text-xs text-slate-500">
                {issue.path}
              </p>
            ) : null}
          </div>
          {issue.fix && !locked && onFix ? (
            <Button variant="secondary" busy={fixing === issue.fix.id} onClick={() => onFix(issue.fix!.id)}>
              {issue.fix.label}
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
