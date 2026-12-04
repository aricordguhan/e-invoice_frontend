import { useState } from 'react';
import { activateUser, createUser, deactivateUser, listUsers } from '../api/admin';
import type { UserRow } from '../api/types';
import { Button } from '../components/ui/Button';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Field, Input, Select } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useAction } from '../hooks/useAction';
import { useAsync } from '../hooks/useAsync';
import { useSession } from '../state/useSession';
import { useToast } from '../state/useToast';
import { ApiError } from '../api/client';
import { FormModal } from './FormParts';

const EMPTY = { role: 'user', fullName: '', email: '', tempPassword: '', companyId: '' };

// Admins manage controllers and users of their company; super admins also manage admins, in the company picked.
export function UsersPage() {
  const { companyId, hasRole, companies } = useSession();
  // A super admin with "All companies" selected chooses the company inside the form.
  const needsCompanyInForm = hasRole('superadmin') && !companyId;
  const toast = useToast();
  const action = useAction();
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const users = useAsync(() => listUsers(companyId), [companyId]);
  const roles = hasRole('superadmin') ? ['admin', 'controller', 'user'] : ['controller', 'user'];

  async function toggle(u: UserRow) {
    try {
      await action.run(u.id, () =>
        u.status === 'active' ? deactivateUser(u.id, companyId) : activateUser(u.id, companyId),
      );
      toast(u.status === 'active' ? 'User deactivated.' : 'User activated.', 'success');
      users.reload();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'The change could not be saved.', 'error');
    }
  }

  const columns: Column<UserRow>[] = [
    { key: 'name', header: 'Name', render: (u) => u.fullName },
    {
      key: 'email',
      header: 'Email',
      render: (u) => <span className="font-mono text-xs">{u.emailMasked}</span>,
    },
    { key: 'role', header: 'Role', render: (u) => u.role },
    {
      key: 'status',
      header: 'Status',
      render: (u) => <StatusBadge status={u.status === 'active' ? 'READY' : 'DISCARDED'} />,
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (u) => (
        <Button variant="secondary" busy={action.pending === u.id} onClick={() => void toggle(u)}>
          {u.status === 'active' ? 'Deactivate' : 'Activate'}
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Users"
        busy={users.loading}
        actions={<Button onClick={() => setCreating(true)}>New user</Button>}
      />
      {users.loading && !users.data ? <Skeleton rows={4} /> : null}
      {users.error ? (
        <ErrorState
          message="The users could not be loaded."
          code={(users.error as ApiError).code}
          onRetry={users.reload}
        />
      ) : null}
      {users.data && users.data.items.length === 0 ? (
        <EmptyState title="No users in this company yet." />
      ) : null}
      {users.data && users.data.items.length > 0 ? (
        <DataTable columns={columns} rows={users.data.items} />
      ) : null}

      <FormModal
        open={creating}
        title="New user"
        submitLabel="Create"
        onClose={() => setCreating(false)}
        onSubmit={async () => {
          // The company goes in the body: the create route reads companyId from the body only. Admins never send one.
          const target = needsCompanyInForm ? form.companyId : companyId;
          await createUser(
            {
              role: form.role,
              fullName: form.fullName,
              email: form.email,
              tempPassword: form.tempPassword,
              ...(target ? { companyId: target } : {}),
            },
            undefined,
          );
          toast(
            'User created. Give them the temporary password; they change it at first sign-in.',
            'success',
          );
          setForm(EMPTY);
          users.reload();
        }}
      >
        {needsCompanyInForm ? (
          <Field label="Company" hint="Required: the user belongs to one company">
            {(id) => (
              <Select
                id={id}
                required
                value={form.companyId}
                onChange={(e) => setForm({ ...form, companyId: e.target.value })}
              >
                <option value="">Choose a company</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : null}
        <Field label="Role">
          {(id) => (
            <Select id={id} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Full name">
          {(id) => (
            <Input
              id={id}
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          )}
        </Field>
        <Field label="Email">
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
    </>
  );
}
