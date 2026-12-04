import { request } from './client';
import type { PublicUser } from './types';

export async function login(email: string, password: string): Promise<PublicUser> {
  return (
    await request<{ user: PublicUser }>('/auth/login', {
      method: 'POST',
      body: { email, password },
      retry: false,
    })
  ).user;
}

export async function logout(): Promise<void> {
  await request<void>('/auth/logout', { method: 'POST', retry: false });
}

// null when no session (401): the app then shows the login page.
export async function currentUser(): Promise<PublicUser | null> {
  try {
    return (await request<{ user: PublicUser }>('/auth/me', { retry: false })).user;
  } catch {
    return null;
  }
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await request<void>('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
}
