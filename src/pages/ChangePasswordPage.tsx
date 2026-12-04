import { useState, type FormEvent } from 'react';
import { changePassword } from '../api/auth';
import { ApiError } from '../api/client';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { useSession } from '../state/useSession';
import { useToast } from '../state/useToast';

const MIN_CHARS = 12;

// Required on first sign-in with a temporary password; also reachable from the header at any time.
export function ChangePasswordPage() {
  const { user } = useSession();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (next.length < MIN_CHARS) {
      setMessage(`The new password must be at least ${MIN_CHARS} characters.`);
      return;
    }
    if (next !== again) {
      setMessage('The two new passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await changePassword(current, next);
      toast('Password changed.', 'success');
      // A full load picks up the new session and clears the password-change requirement.
      window.location.assign('/');
    } catch (err) {
      setMessage(
        err instanceof ApiError && err.status === 403
          ? 'The current password is incorrect.'
          : 'The password could not be changed.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Change password"
        subtitle={
          user?.mustChangePassword
            ? 'Your password is temporary. Choose a new one to continue.'
            : 'Choose a new password.'
        }
      />
      <form onSubmit={submit} className="max-w-sm space-y-4">
        <Field label="Current password">
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete="current-password"
              required
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          )}
        </Field>
        <Field label="New password" hint={`At least ${MIN_CHARS} characters`}>
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete="new-password"
              required
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          )}
        </Field>
        <Field label="Repeat new password">
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete="new-password"
              required
              value={again}
              onChange={(e) => setAgain(e.target.value)}
            />
          )}
        </Field>
        {message ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {message}
          </p>
        ) : null}
        <Button type="submit" busy={busy}>
          Change password
        </Button>
      </form>
    </>
  );
}
