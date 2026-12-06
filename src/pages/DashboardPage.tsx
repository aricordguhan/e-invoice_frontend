import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { dashboardStats } from '../api/reports';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/Cards';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { Select } from '../components/ui/Field';
import { useAsync } from '../hooks/useAsync';
import { useSession } from '../state/useSession';
import { useState } from 'react';
import type { DashboardStats } from '../api/types';

export function DashboardPage() {
  const { companyId, hasRole } = useSession();
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('month');
  const stats = useAsync<DashboardStats>(() => dashboardStats(period, companyId), [period, companyId]);

  return (
    <>
      <PageHeader
        title="Dashboard"
        busy={stats.loading}
        subtitle={hasRole('user') ? 'Your uploads' : 'Documents of the company in scope'}
        actions={
          <Select
            aria-label="Period"
            value={period}
            onChange={(e) => setPeriod(e.target.value as typeof period)}
            className="w-36 py-1"
          >
            <option value="day">By day</option>
            <option value="week">By week</option>
            <option value="month">By month</option>
          </Select>
        }
      />
      {stats.loading && !stats.data ? <Skeleton rows={4} /> : null}
      {stats.error ? (
        <ErrorState
          message="The dashboard could not be loaded."
          code={(stats.error as { code?: string }).code}
          onRetry={stats.reload}
        />
      ) : null}
      {stats.data ? <Body stats={stats.data} /> : null}
    </>
  );
}

function Body({ stats }: { stats: DashboardStats }) {
  if (stats.totals.documents === 0) {
    return (
      <EmptyState
        title="No documents yet."
        action={
          <Link className="underline" to="/ingest">
            Go to Ingest
          </Link>
        }
      />
    );
  }
  const count = (status: string) => stats.byStatus.find((row) => row.status === status)?.count ?? 0;
  const max = Math.max(1, ...stats.byPeriod.map((row) => row.created));
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Documents" value={stats.totals.documents} />
        <StatCard label="Ready" value={count('READY')} />
        <StatCard label="Submitted" value={count('SUBMITTED') + count('QUEUED')} />
        <StatCard label="Accepted" value={count('ACCEPTED')} tone="good" />
        <StatCard label="Rejected" value={count('REJECTED')} tone="bad" />
        <StatCard
          label="Needs attention"
          value={stats.needsAttention.validationFailed + stats.needsAttention.error}
          tone="warn"
        />
        <StatCard
          label="Accepted rate"
          value={stats.totals.acceptedRate === null ? '–' : `${Math.round(stats.totals.acceptedRate * 100)}%`}
        />
        <StatCard label="VAT total (AED)" value={stats.totals.vatTotal.toFixed(2)} />
      </div>

      <section className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
        <h2 className="mb-3 text-sm font-medium">Created per period</h2>
        <ul className="space-y-2">
          {stats.byPeriod.map((row, index) => (
            <li key={row.period} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-3 text-xs">
              <span className="font-mono text-slate-500">{row.period}</span>
              <div className="h-3 rounded bg-slate-100 dark:bg-slate-800">
                <motion.div
                  className="h-3 rounded bg-slate-700 dark:bg-slate-300"
                  initial={{ width: 0 }}
                  animate={{ width: `${(row.created / max) * 100}%` }}
                  transition={{ duration: 0.4, delay: index * 0.03 }}
                />
              </div>
              <span className="text-right font-mono">{row.created}</span>
            </li>
          ))}
        </ul>
      </section>

      {stats.bySource.length > 0 ? (
        <section className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
          <h2 className="mb-3 text-sm font-medium">By source system</h2>
          <table className="w-full text-sm">
            <tbody>
              {stats.bySource.map((row) => (
                <tr key={row.source} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-2 font-mono text-xs">{row.source}</td>
                  <td className="py-2 text-right font-mono">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
      {stats.byCountry.length > 0 ? (
        <section className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
          <h2 className="mb-3 text-sm font-medium">By country</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500">
                <th className="py-2 font-medium">Country</th>
                <th className="py-2 text-right font-medium">Documents</th>
                <th className="py-2 text-right font-medium">Tax reported</th>
              </tr>
            </thead>
            <tbody>
              {stats.byCountry.map((row) => (
                <tr key={row.country} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-2 font-mono text-xs">{row.country}</td>
                  <td className="py-2 text-right font-mono">{row.count}</td>
                  <td className="py-2 text-right font-mono">{row.taxTotal.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
      {stats.byCompany ? (
        <section className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
          <h2 className="mb-3 text-sm font-medium">By company</h2>
          <table className="w-full text-sm">
            <tbody>
              {stats.byCompany.map((row) => (
                <tr key={row.companyId} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-2">{row.name ?? 'Unknown company'}</td>
                  <td className="py-2 text-right font-mono">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </div>
  );
}
