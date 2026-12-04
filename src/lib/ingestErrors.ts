import type { FileError, PreviewInvoice } from '../api/types';

export interface RowIssue {
  column: string;
  message: string;
  fix?: string;
}

export interface RowGroup {
  row: number;
  issues: RowIssue[];
}

export interface ErrorGroups {
  // Rows (of the file) that have at least one error, in file order.
  rows: RowGroup[];
  // Header and column problems, and problems with no row. Shown behind "Show details".
  headerIssues: FileError[];
}

// Groups the errors of a preview: by row, with the column and the message. Header problems (row 1, or no row)
// are kept apart, so the user sees the rows first. Only errors count here; warnings are not grouped.
export function groupErrors(fileErrors: FileError[], invoices: PreviewInvoice[]): ErrorGroups {
  const byRow = new Map<number, RowIssue[]>();
  const headerIssues: FileError[] = [];

  for (const error of fileErrors) {
    if (error.row === null || error.row === undefined || error.row <= 1) {
      headerIssues.push(error);
      continue;
    }
    const list = byRow.get(error.row) ?? [];
    list.push({ column: error.column ?? '–', message: error.message, fix: error.fix });
    byRow.set(error.row, list);
  }

  for (const invoice of invoices) {
    for (const issue of invoice.issues) {
      if (issue.severity !== 'error') continue;
      if (invoice.row === undefined || invoice.row <= 1) {
        headerIssues.push({ message: issue.message, column: issue.path || null, fix: undefined });
        continue;
      }
      const list = byRow.get(invoice.row) ?? [];
      list.push({ column: issue.path || '–', message: issue.message });
      byRow.set(invoice.row, list);
    }
  }

  const rows = [...byRow.entries()].sort(([a], [b]) => a - b).map(([row, issues]) => ({ row, issues }));
  return { rows, headerIssues };
}

// "1 row has errors", "3 rows have errors".
export function rowSummary(count: number): string {
  return count === 1 ? '1 row has errors.' : `${count} rows have errors.`;
}
