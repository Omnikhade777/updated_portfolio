import type { Portfolio } from '../types';

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

export async function fetchPortfolio(preview: boolean): Promise<Portfolio> {
  // Preview uses the admin session cookie and shows drafts. It only works while logged in to the dashboard.
  const url = preview ? `${API_URL}/api/admin/preview/portfolio` : `${API_URL}/api/public/portfolio`;
  const res = await fetch(url, { credentials: preview ? 'include' : 'omit', headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`API responded ${res.status}`);
  return res.json();
}

export async function fetchVersion(): Promise<string> {
  const res = await fetch(`${API_URL}/api/public/version`, { cache: 'no-store' });
  if (!res.ok) throw new Error('version');
  return (await res.json()).version;
}

export type TrackEvent = 'github' | 'linkedin' | 'email';
/** Fire and forget. Never blocks navigation and never throws. */
export function track(event: TrackEvent) {
  try {
    const body = JSON.stringify({ event });
    fetch(`${API_URL}/api/public/track`, { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch {
    /* ignore */
  }
}

export interface ContactPayload { name: string; email: string; subject: string; inquiryType: string; message: string; website: string }
export async function sendContact(endpoint: string, payload: ContactPayload): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, message: data.message };
    if (res.status === 429) return { ok: false, error: data?.error?.message ?? 'Too many messages. Please try again later.' };
    if (res.status === 400) return { ok: false, error: data?.error?.details?.[0]?.message ? `Please check the form: ${data.error.details[0].path} ${data.error.details[0].message}` : 'Please check the form and try again.' };
    return { ok: false };
  } catch {
    return { ok: false };
  }
}
