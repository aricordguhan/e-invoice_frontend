import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/States';

export function NotFoundPage() {
  return (
    <EmptyState
      title="This page does not exist."
      action={
        <Link className="underline" to="/">
          Back to the dashboard
        </Link>
      }
    />
  );
}
