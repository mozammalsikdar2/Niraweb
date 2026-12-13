import { auth } from '../firebase';

export interface AdminSummary {
  users: number;
  conversations: number;
  savedApps: number;
  publishedApps: number;
  providers: {
    gemini: boolean;
    groq: boolean;
    openrouter: boolean;
    pollinations: boolean;
  };
  adminAllowlistConfigured: boolean;
  firebaseAdminConfigured: boolean;
  projectId: string;
}

export interface AdminUser {
  uid: string;
  email: string;
  displayName: string;
  disabled: boolean;
  createdAt: string | null;
  lastSignInAt: string | null;
}

export interface AdminApp {
  id: string;
  ownerId: string;
  title: string;
  publishedSlug: string | null;
  updatedAt: number | null;
}

export interface AdminPublishedApp {
  id: string;
  ownerId: string;
  authorName: string;
  title: string;
  description: string;
  updatedAt: number | null;
}

async function adminRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with the administrator Google account to continue.');
  }

  const token = await user.getIdToken();
  const response = await fetch(path, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  const result = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!response.ok) {
    throw new Error(result.error || `Admin request failed (${response.status}).`);
  }
  return result;
}

export async function checkAdminAccess(): Promise<boolean> {
  if (!auth.currentUser) return false;
  const token = await auth.currentUser.getIdToken();
  const response = await fetch('/api/admin/session', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.ok;
}

export function getAdminSummary(): Promise<AdminSummary> {
  return adminRequest<AdminSummary>('/api/admin/summary');
}

export function getAdminUsers(): Promise<{ users: AdminUser[] }> {
  return adminRequest<{ users: AdminUser[] }>('/api/admin/users');
}

export function getAdminApps(): Promise<{ apps: AdminApp[]; publishedApps: AdminPublishedApp[] }> {
  return adminRequest<{ apps: AdminApp[]; publishedApps: AdminPublishedApp[] }>(
    '/api/admin/apps'
  );
}

export function setAdminUserDisabled(uid: string, disabled: boolean): Promise<void> {
  return adminRequest<void>(`/api/admin/users/${encodeURIComponent(uid)}/status`, {
    method: 'POST',
    body: JSON.stringify({ disabled }),
  });
}

export function unpublishAdminApp(id: string): Promise<void> {
  return adminRequest<void>(`/api/admin/published-apps/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
