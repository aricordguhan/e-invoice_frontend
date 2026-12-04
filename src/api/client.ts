// The only place the browser calls the API. Cookies go with every request (credentials: 'include', so this
// also works when the API is on another origin). Writes carry the CSRF token in X-CSRF-Token. One refresh is
// tried when the access token has expired.
import { HealthResponseSchema, type HealthResponse } from '@shared';

// Read at build time. Unset or empty: '/api' (same origin; the Vite dev proxy forwards it). No trailing slash.
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
// Auth and health live under /api; every resource is versioned under /api/v1.
const API_V1 = `${API_BASE}/v1`;
const baseFor = (path: string) => (path.startsWith('/auth/') ? API_BASE : API_V1);

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function csrfCookie(): string {
  const match = /(?:^|; )csrf=([^;]+)/.exec(document.cookie);
  return match?.[1] ?? '';
}

// When the API is on another origin the page cannot read the csrf cookie, so the token returned by
// GET /auth/csrf is kept here. The server still checks it against the cookie the browser sends.
let csrfFromResponse = '';

async function ensureCsrf(fresh = false): Promise<string> {
  if (!fresh) {
    const fromCookie = csrfCookie();
    if (fromCookie) return fromCookie;
    if (csrfFromResponse) return csrfFromResponse;
  }
  const res = await fetch(`${API_BASE}/auth/csrf`, { credentials: 'include' });
  if (res.ok) {
    const body = (await res.json().catch(() => ({}))) as { csrfToken?: unknown };
    if (typeof body.csrfToken === 'string') csrfFromResponse = body.csrfToken;
  }
  return csrfCookie() || csrfFromResponse;
}

// Reads the error shape { error: { code, message, details } } and turns it into ApiError.
async function toError(res: Response): Promise<ApiError> {
  let code = 'error';
  let message = `Request failed (HTTP ${res.status})`;
  let details: unknown;
  try {
    const body = (await res.json()) as { error?: { code?: string; message?: string; details?: unknown } };
    if (body.error?.code) code = body.error.code;
    if (body.error?.message) message = body.error.message;
    details = body.error?.details;
  } catch {
    // Not JSON (a proxy or a file download failure): keep the generic message.
  }
  return new ApiError(res.status, code, message, details);
}

// Session bookkeeping. lastAuthAt is when this tab last saw or obtained a valid access token (sign-in, /auth/me,
// a refresh). The access token lives 15 minutes, so the session provider refreshes it before then.
let lastAuthAt = 0;
export function markAuthenticated(): void {
  lastAuthAt = Date.now();
}
export function sessionAgeMs(): number {
  return lastAuthAt === 0 ? Number.POSITIVE_INFINITY : Date.now() - lastAuthAt;
}

// Called once the session cannot be renewed (the refresh token is gone, revoked or expired).
type SessionEndedListener = () => void;
const sessionEndedListeners = new Set<SessionEndedListener>();
export function onSessionEnded(listener: SessionEndedListener): () => void {
  sessionEndedListeners.add(listener);
  return () => sessionEndedListeners.delete(listener);
}
function emitSessionEnded(): void {
  lastAuthAt = 0;
  for (const listener of sessionEndedListeners) listener();
}

const REFRESH_LOCK = 'ecm-session-refresh';
let refreshing: Promise<boolean> | null = null;

// One refresh call. 'ended': the server refused the refresh token. 'network': nothing was decided, keep the session.
// A 403 means the CSRF token did not match the cookie (for example the cookie was cleared): get a fresh token, once.
async function refreshOnce(attempt = 0): Promise<'renewed' | 'ended' | 'network'> {
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-CSRF-Token': await ensureCsrf(attempt > 0) },
    });
    if (res.ok) {
      markAuthenticated();
      return 'renewed';
    }
    if (res.status === 403 && attempt === 0) return refreshOnce(1);
    return res.status === 401 ? 'ended' : 'network';
  } catch {
    return 'network';
  }
}

// Refresh for all callers at once. Across tabs, a Web Lock lets one tab refresh at a time: refresh tokens rotate,
// and a second use of the same token would count as reuse and end every session of the user.
async function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    const outcome = navigator.locks
      ? await navigator.locks.request(REFRESH_LOCK, () => refreshOnce())
      : await refreshOnce();
    if (outcome === 'ended') emitSessionEnded();
    return outcome === 'renewed';
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

// Renews the session if it is due (used by the session provider before expiry and after idle).
export async function keepSessionAlive(): Promise<boolean> {
  return refreshSession();
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  form?: FormData;
  // Retry once after a refresh (not for the auth calls themselves).
  retry?: boolean;
  // Set internally: the request is being sent again with a fresh CSRF token.
  csrfRetried?: boolean;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {};
  if (method !== 'GET') headers['X-CSRF-Token'] = await ensureCsrf(options.csrfRetried === true);
  let body: BodyInit | undefined;
  if (options.form) {
    body = options.form;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  const res = await fetch(`${baseFor(path)}${path}`, { method, headers, body, credentials: 'include' });
  if (res.status === 401 && options.retry !== false && !path.startsWith('/auth/')) {
    if (await refreshSession()) return request<T>(path, { ...options, retry: false });
  }
  if (!res.ok) {
    const error = await toError(res);
    // A stale token (for example another tab fetched a new one): get a fresh token and send once more.
    if (error.code === 'csrf_failed' && method !== 'GET' && !options.csrfRetried) {
      return request<T>(path, { ...options, csrfRetried: true });
    }
    throw error;
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// Text bodies (XML) and downloads.
export async function requestText(path: string): Promise<string> {
  const res = await fetch(`${baseFor(path)}${path}`, { credentials: 'include' });
  if (!res.ok) throw await toError(res);
  return res.text();
}

export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/health`, { credentials: 'include' });
  if (!res.ok) {
    throw new ApiError(res.status, 'health', `Health check failed (HTTP ${res.status})`);
  }
  return HealthResponseSchema.parse(await res.json());
}

export { API_BASE, API_V1 };
