// Where to go after sign-in. Only a path inside this app is accepted. Anything else (another site, a
// protocol-relative "//host" URL, a backslash trick, control characters, the login page itself) goes to the home page.
const MAX_LENGTH = 500;

export function safeReturnTo(raw: string | null | undefined): string {
  if (!raw || raw.length > MAX_LENGTH) return '/';
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/';
  for (const char of raw) {
    if (char.charCodeAt(0) < 32 || char === '\\') return '/';
  }
  if (raw === '/login' || raw.startsWith('/login?') || raw.startsWith('/login/')) return '/';
  return raw;
}

// The login address for a visitor who is not signed in on `current` (a path with its query).
export function loginAddressFor(current: string): string {
  return `/login?returnTo=${encodeURIComponent(safeReturnTo(current))}&expired=1`;
}
