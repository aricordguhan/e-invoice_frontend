import type { ValidationIssue } from '../../api/types';
import { EmptyState } from '../../components/ui/States';
import { IssueList } from './IssueList';
import { groupIssues } from './documentView';

// Our checks, the FTA's rules and SAP DRC's errors, each with its rule ID, message and XPath location.
export function ValidationTab({
  issues,
  locked,
  fixing,
  onFix,
}: {
  issues: ValidationIssue[];
  locked: boolean;
  fixing: string | null;
  onFix: (fixId: string) => void;
}) {
  if (issues.length === 0) {
    return <EmptyState title="No problems found. This document is ready to send." />;
  }
  const groups = groupIssues(issues);
  const sections: { title: string; items: ValidationIssue[] }[] = [
    { title: 'Checks', items: groups.checks },
    { title: 'Tax authority (FTA)', items: groups.authority },
    { title: 'SAP DRC', items: groups.drc },
  ];
  return (
    <div className="space-y-6">
      {sections
        .filter((section) => section.items.length > 0)
        .map((section) => (
          <section key={section.title} aria-label={section.title}>
            <h2 className="mb-2 text-sm font-semibold">
              {section.title} ({section.items.length})
            </h2>
            <IssueList issues={section.items} locked={locked} fixing={fixing} onFix={onFix} />
          </section>
        ))}
    </div>
  );
}
