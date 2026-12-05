import type { DocumentDetail } from '../../api/types';
import { formatAmount, lineTax } from './documentView';

// The invoice lines, with the columns of the old app.
export function LinesTable({ lines }: { lines: DocumentDetail['lines'] }) {
  if (lines.length === 0) return null;
  return (
    <section
      aria-label="Line items"
      className="mt-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800"
    >
      <h2 className="px-4 pt-4 text-sm font-semibold">Line items</h2>
      <table className="mt-2 min-w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-900">
          <tr>
            <th className="px-3 py-2 font-medium">Description</th>
            <th className="px-3 py-2 font-medium">Item / HSN</th>
            <th className="px-3 py-2 text-right font-medium">Qty</th>
            <th className="px-3 py-2 font-medium">Unit</th>
            <th className="px-3 py-2 text-right font-medium">Price</th>
            <th className="px-3 py-2 text-right font-medium">Discount</th>
            <th className="px-3 py-2 font-medium">VAT cat.</th>
            <th className="px-3 py-2 text-right font-medium">Rate %</th>
            <th className="px-3 py-2 text-right font-medium">Net</th>
            <th className="px-3 py-2 text-right font-medium">Tax</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => (
            <tr key={line.lineNo ?? index} className="border-t border-slate-200 dark:border-slate-800">
              <td className="px-3 py-2">{line.description}</td>
              <td className="px-3 py-2 font-mono text-xs">
                {[line.itemCode, line.commodityCode].filter(Boolean).join(' / ') || '–'}
              </td>
              <td className="px-3 py-2 text-right font-mono">{line.quantity}</td>
              <td className="px-3 py-2 font-mono text-xs">{line.unitCode ?? '–'}</td>
              <td className="px-3 py-2 text-right font-mono">{formatAmount(line.unitPrice) ?? '–'}</td>
              <td className="px-3 py-2 text-right font-mono">{formatAmount(line.discount) ?? '–'}</td>
              <td className="px-3 py-2">{line.vatCategory}</td>
              <td className="px-3 py-2 text-right font-mono">{line.vatRate}</td>
              <td className="px-3 py-2 text-right font-mono">{formatAmount(line.lineNet) ?? '–'}</td>
              <td className="px-3 py-2 text-right font-mono">{lineTax(line) ?? '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
