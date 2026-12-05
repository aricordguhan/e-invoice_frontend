import { useState } from 'react';
import { getRulesCatalogue } from '../api/countries';
import type { CatalogueRule } from '../api/types';
import { Select } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState, Skeleton } from '../components/ui/States';
import { useAsync } from '../hooks/useAsync';

type IdSet = 'new' | 'old';

// The rule IDs of one rule in the chosen set; a rule with none in that set says so.
function RuleIds({ rule, idSet }: { rule: CatalogueRule; idSet: IdSet }) {
  const ids = idSet === 'new' ? rule.newIds : rule.oldIds;
  if (ids.length === 0) return <span className="text-xs text-slate-400">no rule ID</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {ids.map((id) => (
        <code key={id} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-slate-800">
          {id}
        </code>
      ))}
    </span>
  );
}

function RuleList({ rules, idSet }: { rules: CatalogueRule[]; idSet: IdSet }) {
  return (
    <ul className="space-y-2">
      {rules.map((rule) => (
        <li key={rule.text} className="text-sm">
          <p>{rule.text}</p>
          <RuleIds rule={rule} idSet={idSet} />
        </li>
      ))}
    </ul>
  );
}

// Country compliance packs: the pre-submission rules and output format per country (from the old app).
export function CountryRulesPage() {
  const catalogue = useAsync(() => getRulesCatalogue(), []);
  const [idSet, setIdSet] = useState<IdSet>('new');

  return (
    <>
      <PageHeader
        title="Country Rules"
        busy={catalogue.loading}
        subtitle="Pre-submission validation rules and output format per country"
        actions={
          <label className="flex items-center gap-2 text-sm">
            <span className="text-slate-500">Rule IDs</span>
            <Select aria-label="Rule IDs" value={idSet} onChange={(e) => setIdSet(e.target.value as IdSet)}>
              <option value="new">This app (AE-*)</option>
              <option value="old">Old app (AE_*)</option>
            </Select>
          </label>
        }
      />
      {catalogue.loading && !catalogue.data ? <Skeleton rows={6} /> : null}
      {catalogue.error ? (
        <ErrorState message="The rules could not be loaded." onRetry={catalogue.reload} />
      ) : null}
      {catalogue.data ? (
        <div className="space-y-4">
          <section
            aria-label="Rules for every document"
            className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
          >
            <h2 className="mb-3 text-sm font-semibold">Rules applied to every document</h2>
            <RuleList rules={catalogue.data.common} idSet={idSet} />
          </section>
          {catalogue.data.packs.map((pack) => (
            <section
              key={pack.code}
              aria-label={pack.name}
              className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
            >
              <h2 className="mb-3 text-sm font-semibold">
                {pack.name} <span className="text-slate-500">({pack.code})</span>
              </h2>
              <dl className="mb-4 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                <div className="flex gap-2">
                  <dt className="text-slate-500">Scheme</dt>
                  <dd>{pack.scheme}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-slate-500">Authority</dt>
                  <dd>{pack.authority}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-slate-500">Format</dt>
                  <dd>{pack.payloadFormat.toUpperCase()}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-slate-500">Currency</dt>
                  <dd>{pack.currency}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-slate-500">Tax rates</dt>
                  <dd>{pack.taxRates.map((r) => `${r}%`).join(', ')}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-slate-500">Cancellation</dt>
                  <dd>{pack.cancellation}</dd>
                </div>
              </dl>
              <RuleList rules={pack.rules} idSet={idSet} />
              {idSet === 'new' && pack.newOnly.length > 0 ? (
                <>
                  <h3 className="mb-2 mt-4 text-sm font-semibold">Checks only in this app</h3>
                  <ul className="space-y-2">
                    {pack.newOnly.map((rule) => (
                      <li key={rule.id} className="text-sm">
                        <p>{rule.text}</p>
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-slate-800">
                          {rule.id}
                        </code>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </section>
          ))}
        </div>
      ) : null}
    </>
  );
}
