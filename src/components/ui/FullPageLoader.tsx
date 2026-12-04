import { Spinner } from './Spinner';

// Shown while the app does not know yet whether there is a session. No route renders under it.
export function FullPageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner label="Loading" className="h-8 w-8" />
    </div>
  );
}
