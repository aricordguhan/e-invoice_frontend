import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { getDrcSettings, getPush, listPushes, reprocessPush, saveDrcSettings, testDrc } from '../api/admin';
import type { DrcPush } from '../api/types';
import { Button } from '../components/ui/Button';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Field, Input } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { CodeBlock } from '../components/ui/Cards';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useAction } from '../hooks/useAction';
import { useAsync } from '../hooks/useAsync';
import { useSession } from '../state/useSession';
import { useToast } from '../state/useToast';
import { ApiError } from '../api/client';

// The company's SAP DRC settings (the secret is write-only), a login test, and the push log.
export function DrcPage() {
  const { companyId, hasRole } = useSession();
  const toast = useToast();
  const action = useAction();
  // A super admin must pick a company first: the settings belong to one company.
  const needsPick = hasRole('superadmin') && !companyId;
  const [tab, setTab] = useState<'all' | 'failed' | 'unmatched'>('all');
  const settings = useAsync(
    () => (needsPick ? Promise.resolve(null) : getDrcSettings(companyId)),
    [companyId, needsPick],
  );
  const pushes = useAsync(
    () => listPushes(companyId, tab === 'all' ? undefined : tab).then((r) => r.pushes),
    [companyId, tab],
  );
  const [openPush, setOpenPush] = useState<string | null>(null);
  const push = useAsync(
    () => (openPush ? getPush(openPush, companyId) : Promise.resolve(null)),
    [openPush, companyId],
  );
  const [form, setForm] = useState({ baseUrl: '', tokenUrl: '', clientId: '', clientSecret: '' });
  const [busy, setBusy] = useState(false);
  // null = unchanged; otherwise the switch the user set, saved with the other settings.
  const [autoSubmit, setAutoSubmit] = useState<boolean | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const filled = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== ''));
    const body = autoSubmit === null ? filled : { ...filled, autoSubmit };
    try {
      await saveDrcSettings(body, companyId);
      setForm({ baseUrl: '', tokenUrl: '', clientId: '', clientSecret: '' });
      setAutoSubmit(null);
      toast('Settings saved. The secret is stored encrypted and is not shown again.', 'success');
      settings.reload();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'The settings could not be saved.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    try {
      const result = await testDrc(companyId);
      toast(
        `SAP DRC login works (token valid for ${Math.round(result.expiresInSeconds / 60)} min).`,
        'success',
      );
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'The login test failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function downloadPush(row: DrcPush) {
    try {
      const full = await getPush(row.id, companyId);
      const blob = new Blob([full.content ?? ''], { type: 'application/xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `drc-push-${row.id}.xml`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'The push could not be downloaded.', 'error');
    }
  }

  async function doReprocess(row: DrcPush) {
    try {
      await action.run(`reprocess:${row.id}`, () => reprocessPush(row.id));
      toast('Push reprocessed.', 'success');
      pushes.reload();
      if (openPush === row.id) push.reload();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'The push could not be reprocessed.', 'error');
    }
  }

  const columns: Column<DrcPush>[] = [
    {
      key: 'when',
      header: 'Received',
      render: (p) => <span className="font-mono text-xs">{new Date(p.receivedAt).toLocaleString()}</span>,
    },
    { key: 'kind', header: 'Kind', render: (p) => p.kind },
    {
      key: 'action',
      header: 'Action',
      render: (p) => <span className="font-mono text-xs">{p.action ?? '-'}</span>,
    },
    { key: 'status', header: 'Result', render: (p) => p.processing.status },
    {
      key: 'doc',
      header: 'Document',
      render: (p) =>
        p.documentId ? (
          <Link className="text-brand-700 underline dark:text-brand-400" to={`/documents/${p.documentId}`} onClick={(e) => e.stopPropagation()}>
            {p.documentId}
          </Link>
        ) : (
          '-'
        ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right space-x-2',
      render: (p) => (
        <>
          <Button variant="secondary" onClick={(e) => { e.stopPropagation(); void downloadPush(p); }}>Download</Button>
          {hasRole('superadmin') ? (
            <Button variant="secondary" busy={action.pending === `reprocess:${p.id}`} onClick={(e) => { e.stopPropagation(); void doReprocess(p); }}>
              Reprocess
            </Button>
          ) : null}
        </>
      ),
    },
  ];

  if (needsPick) {
    return (
      <>
        <PageHeader title="SAP DRC" />
        <EmptyState title="Pick a company in the top bar to see its SAP DRC settings." />
      </>
    );
  }
  return (
    <>
      <PageHeader
        busy={settings.loading}
        title="SAP DRC"
        subtitle="Peppol Exchange connection of this company"
      />
      {settings.loading && !settings.data ? <Skeleton rows={4} /> : null}
      {settings.error ? (
        <ErrorState message="The settings could not be loaded." onRetry={settings.reload} />
      ) : null}
      {settings.data ? (
        <section className="mb-8 space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Participant {settings.data.peppolParticipantId} · client ID{' '}
            {settings.data.clientIdMasked ?? 'not set'} · secret{' '}
            {settings.data.hasSecret ? 'stored' : 'not set'}
          </p>
          <form onSubmit={save} className="grid gap-3 md:grid-cols-2">
            <Field label="Service URL" hint={settings.data.baseUrl ?? 'Not set'}>
              {(id) => (
                <Input
                  id={id}
                  type="url"
                  placeholder="https://"
                  value={form.baseUrl}
                  onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
                />
              )}
            </Field>
            <Field label="Token URL" hint={settings.data.tokenUrl ?? 'Not set'}>
              {(id) => (
                <Input
                  id={id}
                  type="url"
                  placeholder="https://"
                  value={form.tokenUrl}
                  onChange={(e) => setForm({ ...form, tokenUrl: e.target.value })}
                />
              )}
            </Field>
            <Field label="Client ID" hint="Leave empty to keep the current value">
              {(id) => (
                <Input
                  id={id}
                  autoComplete="off"
                  value={form.clientId}
                  onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                />
              )}
            </Field>
            <Field label="Client secret" hint="Write only. Leave empty to keep the stored secret.">
              {(id) => (
                <Input
                  id={id}
                  type="password"
                  autoComplete="new-password"
                  value={form.clientSecret}
                  onChange={(e) => setForm({ ...form, clientSecret: e.target.value })}
                />
              )}
            </Field>
            <label className="flex items-center gap-2 text-sm md:col-span-2">
              <input
                type="checkbox"
                checked={autoSubmit ?? settings.data.autoSubmit}
                onChange={(e) => setAutoSubmit(e.target.checked)}
              />
              Auto-submit valid documents
            </label>
            <div className="flex gap-2 md:col-span-2">
              <Button type="submit" busy={busy}>
                Save settings
              </Button>
              <Button variant="secondary" busy={busy} onClick={() => void test()}>
                Test login
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      <h2 className="mb-3 text-sm font-medium">Push log</h2>
      <div className="mb-3 flex gap-2">
        {([
          ['all', 'All'],
          ['failed', 'Failed'],
          ['unmatched', 'Unmatched'],
        ] as const).map(([key, label]) => (
          <Button key={key} variant={tab === key ? 'primary' : 'secondary'} onClick={() => setTab(key)}>
            {label}
          </Button>
        ))}
      </div>
      {pushes.error ? (
        <ErrorState message="The push log could not be loaded." onRetry={pushes.reload} />
      ) : null}
      {pushes.loading && !pushes.data ? <Skeleton rows={3} /> : null}
      {pushes.data && pushes.data.length === 0 ? <EmptyState title="No pushes in this view." /> : null}
      {pushes.data && pushes.data.length > 0 ? (
        <DataTable columns={columns} rows={pushes.data} onRowClick={(row) => setOpenPush(row.id)} />
      ) : null}
      {push.loading && openPush && !push.data ? <Skeleton rows={2} /> : null}
      {push.data ? (
        <section className="mt-4 space-y-2">
          <h3 className="text-sm font-medium">Decoded content of the push</h3>
          <CodeBlock>{push.data.content ?? '(no content)'}</CodeBlock>
        </section>
      ) : null}
    </>
  );
}
