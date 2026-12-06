// Pure view logic for the Cockpit detail page: no React, no fetching. Covered by documentView.test.ts.
import type { DocumentDetail, HistoryEvent, ValidationIssue } from '../../api/types';

export type ResultTone = 'good' | 'bad';

// Decimal128 values arrive as {"$numberDecimal": "105.00"}. Plain strings and numbers are accepted too.
export function moneyText(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value.toFixed(2) : null;
  if (value && typeof value === 'object' && '$numberDecimal' in value) {
    const text = (value as { $numberDecimal: unknown }).$numberDecimal;
    return typeof text === 'string' ? text : null;
  }
  return null;
}

// Two decimals for display ("105" -> "105.00"). A value with more digits is shown as it was stored.
export function formatAmount(value: unknown): string | null {
  const text = moneyText(value);
  if (text === null) return null;
  if (!/^-?\d+(\.\d+)?$/.test(text)) return text;
  const [whole = '', fraction = ''] = text.split('.');
  return fraction.length > 2 ? text : `${whole}.${(fraction + '00').slice(0, 2)}`;
}

export interface ResultBoxView {
  tone: ResultTone;
  title: string;
  final: boolean;
}

// The box on top of the Overview: the FTA verdict when there is one, otherwise the reason the document stopped.
export function resultBox(
  doc: Pick<DocumentDetail, 'status' | 'ftaVerdict' | 'validation'>,
): ResultBoxView | null {
  if (doc.ftaVerdict === 'RE') return { tone: 'bad', title: 'Rejected by the FTA (MLS RE)', final: true };
  if (doc.ftaVerdict === 'AP' || doc.ftaVerdict === 'AB') {
    return { tone: 'good', title: `Accepted by the FTA (MLS ${doc.ftaVerdict})`, final: true };
  }
  if (doc.status === 'REJECTED') return { tone: 'bad', title: 'Rejected by SAP DRC', final: false };
  const count = doc.validation.length;
  if (count > 0 && doc.status === 'VALIDATION_FAILED') {
    return {
      tone: 'bad',
      title: `Validation failed with ${count} issue${count === 1 ? '' : 's'}`,
      final: false,
    };
  }
  return null;
}

export interface IssueGroups {
  checks: ValidationIssue[];
  authority: ValidationIssue[];
  drc: ValidationIssue[];
}

// Our own checks, the FTA's (ruleId starts with FTA-) and SAP DRC's (DRC-).
export function groupIssues(issues: ValidationIssue[]): IssueGroups {
  return {
    checks: issues.filter((issue) => !/^(FTA|DRC)-/.test(issue.ruleId)),
    authority: issues.filter((issue) => issue.ruleId.startsWith('FTA-')),
    drc: issues.filter((issue) => issue.ruleId.startsWith('DRC-')),
  };
}

// The rule as people know it: "FTA-ibr-tdd-58" is shown as "ibr-tdd-58".
export function ruleLabel(ruleId: string): string {
  return ruleId.replace(/^(FTA|DRC)-/, '');
}

export interface TotalRow {
  key: 'net' | 'tax' | 'gross' | 'payable';
  label: string;
  value: string | null;
  bold: boolean;
}

// Net, tax, gross and payable as calculated from the lines (the stored totals).
export function totalsRows(totals: DocumentDetail['totals']): TotalRow[] {
  const t = totals ?? {};
  return [
    { key: 'net', label: 'Net', value: formatAmount(t.taxExclusive), bold: false },
    { key: 'tax', label: 'Tax', value: formatAmount(t.vatTotal), bold: false },
    { key: 'gross', label: 'Gross', value: formatAmount(t.taxInclusive), bold: true },
    { key: 'payable', label: 'Payable', value: formatAmount(t.payable), bold: false },
  ];
}

const KIND_LABELS: Record<string, string> = {
  delivery: 'Delivery receipt',
  tdd: 'TDD receipt',
  mls: 'FTA or buyer MLS',
  error: 'SAP DRC error',
  incoming: 'Incoming invoice',
  unknown: 'Other message',
};

export interface AttachmentRow {
  at: string;
  label: string;
  summary: string;
}

// The SAP DRC messages for a document, from its history (the Attachments tab until the push store exists).
export function attachmentRows(events: HistoryEvent[]): AttachmentRow[] {
  return events
    .filter((event) => event.kind === 'drc')
    .map((event) => {
      const kind = event.action.replace(/^drc\.push\./, '');
      return { at: event.at, label: KIND_LABELS[kind] ?? 'Other message', summary: event.summary };
    });
}

// The attachment name shown for one SAP DRC message (kind and sender decide it).
export function pushLabel(kind: string, sender: string | null): string {
  if (kind === 'delivery') return 'Delivery receipt';
  if (kind === 'tdd') return 'TDD receipt';
  if (kind === 'mls') return sender === 'buyer' ? 'Buyer MLS' : sender === 'fta' ? 'FTA MLS' : 'MLS';
  if (kind === 'error') return 'SAP DRC error';
  if (kind === 'incoming') return 'Incoming invoice';
  return 'Other message';
}

export function senderText(sender: string | null): string {
  if (sender === 'fta') return 'FTA';
  if (sender === 'buyer') return 'Buyer access point';
  return 'SAP DRC';
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null) return '—';
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
}

// Line VAT for display: the amount the ERP sent, otherwise net x rate (rounded to two decimals).
export function lineTax(line: {
  lineNet?: unknown;
  vatRate: number;
  lineTaxAmount?: unknown;
}): string | null {
  const declared = moneyText(line.lineTaxAmount);
  if (declared !== null) return formatAmount(declared);
  const netText = moneyText(line.lineNet);
  if (netText === null) return null;
  const net = Number(netText);
  if (!Number.isFinite(net)) return null;
  return (Math.round(net * line.vatRate) / 100).toFixed(2);
}

// The newest MLS from the FTA (any MLS when the sender is unknown); the buyer's MLS is not the verdict.
export function latestMls<T extends { kind: string; sender: string | null; receivedAt: string }>(
  pushes: T[],
): T | null {
  const mls = pushes.filter((p) => p.kind === 'mls' && p.sender !== 'buyer');
  const fta = mls.filter((p) => p.sender === 'fta');
  const pool = fta.length > 0 ? fta : mls;
  return pool.reduce<T | null>((best, p) => (!best || p.receivedAt > best.receivedAt ? p : best), null);
}
