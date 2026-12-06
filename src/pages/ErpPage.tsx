import { useState } from 'react';
import { createErp, listErp, revokeErp, rotateErpKey, setErpAutoSubmit } from '../api/admin';
import type { ErpSystem } from '../api/types';
import { ApiError } from '../api/client';
import { Button } from '../components/ui/Button';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Field, Input, Select } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { CodeBlock } from '../components/ui/Cards';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useAction } from '../hooks/useAction';
import { useAsync } from '../hooks/useAsync';
import { useSession } from '../state/useSession';
import { useToast } from '../state/useToast';
import { FormModal } from './FormParts';

// ERP systems send invoices with an API key (X-API-Key). The key is shown once, when it is made.
export function ErpPage() {
  const { companyId } = useSession();
  const toast = useToast();
  const action = useAction();
  const list = useAsync(() => listErp(companyId).then((r) => r.items), [companyId]);
  const [name, setName] = useState('');
  const [type, setType] = useState<'SAP' | 'Oracle' | 'Microsoft' | 'Other'>('Other');
  const [creating, setCreating] = useState(false);
  const [revealed, setRevealed] = useState<{ system: string; key: string } | null>(null);

  async function rotate(system: ErpSystem) {
    try {
      const result = await action.run(`rotate:${system.id}`, () => rotateErpKey(system.id, companyId));
      setRevealed({ system: result.erpSystem.name, key: result.apiKey });
      list.reload();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'The key could not be replaced.', 'error');
    }
  }

  // Auto-submit: valid documents from this system are queued for SAP DRC on intake.
  async function toggleAutoSubmit(system: ErpSystem) {
    try {
      await action.run(`auto:${system.id}`, () => setErpAutoSubmit(system.id, !system.autoSubmit, companyId));
      toast(
        system.autoSubmit ? `Auto-submit off for ${system.name}.` : `Auto-submit on for ${system.name}.`,
        'success',
      );
      list.reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The change could not be saved.', 'error');
    }
  }

  async function revoke(system: ErpSystem) {
    try {
      await action.run(`revoke:${system.id}`, () => revokeErp(system.id, companyId));
      toast('Key revoked.', 'success');
      list.reload();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'The key could not be revoked.', 'error');
    }
  }

  const columns: Column<ErpSystem>[] = [
    { key: 'name', header: 'Name', render: (s) => <span className="font-mono">{s.name}</span> },
    { key: 'type', header: 'Type', render: (s) => s.type ?? 'Other' },
    {
      key: 'prefix',
      header: 'Key prefix',
      render: (s) => <span className="font-mono text-xs">{s.keyPrefix}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => <StatusBadge status={s.status === 'active' ? 'READY' : 'DISCARDED'} />,
    },
    {
      key: 'used',
      header: 'Last used',
      render: (s) => (s.lastUsedAt ? new Date(s.lastUsedAt).toLocaleString() : 'never'),
    },
    {
      key: 'keyChanged',
      header: 'Key changed',
      render: (s) => (s.keyChangedAt ? new Date(s.keyChangedAt).toLocaleString() : 'never'),
    },
    {
      key: 'auto',
      header: 'Auto-submit',
      render: (s) => (
        <input
          type="checkbox"
          aria-label={`Auto-submit for ${s.name}`}
          checked={s.autoSubmit}
          disabled={s.status !== 'active' || action.pending === `auto:${s.id}`}
          onChange={() => void toggleAutoSubmit(s)}
        />
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right space-x-2',
      render: (s) => (
        <>
          <Button
            variant="secondary"
            busy={action.pending === `rotate:${s.id}`}
            onClick={() => void rotate(s)}
          >
            New key
          </Button>
          <Button variant="danger" busy={action.pending === `revoke:${s.id}`} onClick={() => void revoke(s)}>
            Revoke
          </Button>
        </>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="ERP systems"
        busy={list.loading}
        actions={<Button onClick={() => setCreating(true)}>New ERP system</Button>}
      />
      {list.loading && !list.data ? <Skeleton rows={3} /> : null}
      {list.error ? (
        <ErrorState
          message="The ERP systems could not be loaded."
          code={(list.error as ApiError).code}
          onRetry={list.reload}
        />
      ) : null}
      {list.data && list.data.length === 0 ? (
        <EmptyState
          title="No ERP systems yet."
          action={<Button onClick={() => setCreating(true)}>Add one</Button>}
        />
      ) : null}
      {list.data && list.data.length > 0 ? <DataTable columns={columns} rows={list.data} /> : null}

      <FormModal
        open={creating}
        title="New ERP system"
        submitLabel="Create and show key"
        onClose={() => setCreating(false)}
        onSubmit={async () => {
          const created = await createErp(name, type, companyId);
          setName('');
          setType('Other');
          setRevealed({ system: created.erpSystem.name, key: created.apiKey });
          list.reload();
        }}
      >
        <Field label="Name" hint="Letters, digits, dot, dash or underscore, for example SAP-S4-PROD">
          {(id) => <Input id={id} required value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label="Type">
          {(id) => (
            <Select id={id} value={type} onChange={(e) => setType(e.target.value as 'SAP' | 'Oracle' | 'Microsoft' | 'Other')}>
              <option value="SAP">SAP</option>
              <option value="Oracle">Oracle</option>
              <option value="Microsoft">Microsoft</option>
              <option value="Other">Other</option>
            </Select>
          )}
        </Field>
      </FormModal>

      <Modal
        open={revealed !== null}
        title={`API key for ${revealed?.system ?? ''}`}
        onClose={() => setRevealed(null)}
      >
        <p role="alert" className="mb-3 text-sm text-amber-700 dark:text-amber-400">
          Copy this key now. It is shown only once and cannot be read again.
        </p>
        <CodeBlock>{revealed?.key ?? ''}</CodeBlock>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              void navigator.clipboard?.writeText(revealed?.key ?? '');
              toast('Copied.', 'success');
            }}
          >
            Copy
          </Button>
          <Button onClick={() => setRevealed(null)}>Done</Button>
        </div>
      </Modal>
    </>
  );
}
