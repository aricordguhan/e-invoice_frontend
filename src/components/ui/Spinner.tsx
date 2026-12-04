// The one loading indicator: a small rotating ring (Tailwind animate-spin, no library).
// role="status" lets screen readers and the browser tests find it while something is loading.
export function Spinner({ label = 'Loading', className = '' }: { label?: string; className?: string }) {
  return (
    <span
      role="status"
      aria-label={label}
      className={`inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  );
}
