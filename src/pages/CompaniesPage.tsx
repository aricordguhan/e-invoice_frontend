import { useState } from 'react';
import { createCompany, deleteCompany, listCompanies, reactivateCompany, suspendCompany } from '../api/admin';
import type { Company } from '../api/types';
import { ApiError } from '../api/client';
import { Button } from '../components/ui/Button';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Field, Input, Select } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useAction } from '../hooks/useAction';
import { useAsync } from '../hooks/useAsync';
import { useToast } from '../state/useToast';
import { FormModal } from './FormParts';

const EMPTY = { name: '', trn: '', peppolParticipantId: '0235:', fullName: '', email: '', tempPassword: '' };

// Super admin only: companies, and the first admin of each.
export function CompaniesPage() {
  const toast = useToast();
  const action = useAction();
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [suspendFor, setSuspendFor] = useState<Company | null>(null);
  const [deleteFor, setDeleteFor] = useState<Company | null>(null);
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState('');
  const list = useAsync(() => listCompanies({ page, status: status || undefined }), [page, status]);

  async function reactivate(company: Company) {
    try {
      await action.run(company.id, () => reactivateCompany(company.id));
      toast('Company reactivated.', 'success');
      list.reload();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'The company could not be reactivated.', 'error');
    }
  }

  const columns: Column<Company>[] = [
    { key: 'name', header: 'Company', render: (c) => c.name },
    { key: 'trn', header: 'TRN', render: (c) => <span className="font-mono">{c.trn}</span> },
    {
      key: 'pid',
      header: 'Participant ID',
      render: (c) => <span className="font-mono">{c.peppolParticipantId}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <StatusBadge status={c.status === 'active' ? 'READY' : 'DISCARDED'} />,
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right space-x-2',
      render: (c) => (
        <>
          {c.status === 'active' ? (
            <Button variant="secondary" onClick={() => setSuspendFor(c)}>
              Suspend
            </Button>
          ) : (
            <Button variant="secondary" busy={action.pending === c.id} onClick={() => void reactivate(c)}>
              Reactivate
            </Button>
          )}
          <Button variant="danger" onClick={() => setDeleteFor(c)}>
            Delete
          </Button>
        </>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Companies"
        busy={list.loading}
        actions={<Button onClick={() => setCreating(true)}>New company</Button>}
      />
      <div className="mb-4">
        <Select
          aria-label="Status"
          className="w-44"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </Select>
      </div>
      {list.loading && !list.data ? <Skeleton rows={4} /> : null}
      {list.error ? (
        <ErrorState
          message="The companies could not be loaded."
          code={(list.error as ApiError).code}
          onRetry={list.reload}
        />
      ) : null}
      {list.data && list.data.total === 0 ? (
        <EmptyState
          title="No companies yet."
          action={<Button onClick={() => setCreating(true)}>Create the first company</Button>}
        />
      ) : null}
      {list.data && list.data.total > 0 ? (
        <>
          <DataTable columns={columns} rows={list.data.items} />
          <Pagination page={page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} />
        </>
      ) : null}

      <FormModal
        open={creating}
        title="New company and its first admin"
        submitLabel="Create"
        onClose={() => setCreating(false)}
        onSubmit={async () => {
          await createCompany({
            company: {
              name: form.name,
              trn: form.trn,
              country: 'AE',
              peppolParticipantId: form.peppolParticipantId,
            },
            admin: { fullName: form.fullName, email: form.email, tempPassword: form.tempPassword },
          });
          toast('Company created. Its admin can sign in with the temporary password.', 'success');
          setForm(EMPTY);
          list.reload();
        }}
      >
        <Field label="Company name">
          {(id) => (
            <Input
              id={id}
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          )}
        </Field>
        <Field label="TRN" hint="15 digits">
          {(id) => (
            <Input
              id={id}
              required
              value={form.trn}
              onChange={(e) => setForm({ ...form, trn: e.target.value })}
            />
          )}
        </Field>
        <Field label="Peppol participant ID" hint="0235:<10-digit TIN>">
          {(id) => (
            <Input
              id={id}
              required
              value={form.peppolParticipantId}
              onChange={(e) => setForm({ ...form, peppolParticipantId: e.target.value })}
            />
          )}
        </Field>
        <Field label="Admin full name">
          {(id) => (
            <Input
              id={id}
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          )}
        </Field>
        <Field label="Admin email">
          {(id) => (
            <Input
              id={id}
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          )}
        </Field>
        <Field label="Temporary password" hint="At least 12 characters">
          {(id) => (
            <Input
              id={id}
              type="password"
              required
              minLength={12}
              value={form.tempPassword}
              onChange={(e) => setForm({ ...form, tempPassword: e.target.value })}
            />
          )}
        </Field>
      </FormModal>

      <FormModal
        open={suspendFor !== null}
        title={`Suspend ${suspendFor?.name ?? ''}?`}
        submitLabel="Suspend"
        onClose={() => setSuspendFor(null)}
        onSubmit={async () => {
          if (!suspendFor) return;
          await suspendCompany(suspendFor.id, reason);
          toast('Company suspended.', 'success');
          setReason('');
          list.reload();
        }}
      >
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Its users cannot sign in, and its DRC pushes and API keys are refused.
        </p>
        <Field label="Reason">
          {(id) => (
            <Input
              id={id}
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
      </FormModal>

      <Modal open={deleteFor !== null} title={`Delete ${deleteFor?.name ?? ''}?`} onClose={() => setDeleteFor(null)}>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          This permanently deletes <span className="font-medium">{deleteFor?.name}</span>. Only empty companies can be
          deleted; companies with data must be suspended instead.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteFor(null)}>Cancel</Button>
          <Button
            variant="danger"
            busy={action.pending === `delete:${deleteFor?.id ?? ''}`}
            onClick={() => {
              const company = deleteFor;
              if (!company) return;
              void action
                .run(`delete:${company.id}`, () => deleteCompany(company.id))
                .then(() => {
                  toast('Company deleted.', 'success');
                  setDeleteFor(null);
                  list.reload();
                })
                .catch((err) => {
                  toast(err instanceof ApiError ? err.message : 'The company could not be deleted.', 'error');
                });
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>
    </>
  );
}
