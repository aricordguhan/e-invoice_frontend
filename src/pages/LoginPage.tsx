import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { ThemeToggle } from '../components/layout/ThemeToggle';
import type { ThemeChoice } from '../hooks/useTheme';
import { useSession } from '../state/useSession';
import { safeReturnTo } from '../lib/returnTo';

export function LoginPage({
  theme,
  onThemeChange,
}: {
  theme: ThemeChoice;
  onThemeChange: (choice: ThemeChoice) => void;
}) {
  const { user, login } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // Where to go after sign-in: the page the visitor asked for (internal paths only).
  const returnTo = safeReturnTo(params.get('returnTo'));
  const expired = params.get('expired') === '1';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (user) return <Navigate to={returnTo} replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await login(email, password);
      navigate(returnTo, { replace: true });
    } catch (err) {
      // The same message for an unknown account and a wrong password (no account enumeration).
      if (err instanceof ApiError && err.status === 429) {
        setMessage('Too many attempts. Wait 15 minutes and try again.');
      } else {
        setMessage('The email or password is incorrect.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="absolute right-4 top-4">
        <ThemeToggle value={theme} onChange={onThemeChange} />
      </div>
      <form
        onSubmit={submit}
        className="w-full max-w-sm space-y-5 rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div>
          <h1 className="text-xl font-semibold">Sign in</h1>
          <p className="mt-1 text-sm text-slate-500">{import.meta.env.VITE_APP_NAME}</p>
        </div>
        <Field label="Email">
          {(id) => (
            <Input
              id={id}
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>
        <Field label="Password">
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
        {expired && !message ? (
          <p role="status" className="text-sm text-amber-700 dark:text-amber-300">
            Your session has expired, please sign in again.
          </p>
        ) : null}
        {message ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {message}
          </p>
        ) : null}
        <Button type="submit" busy={busy} className="w-full">
          Sign in
        </Button>
      </form>
    </div>
  );
}
