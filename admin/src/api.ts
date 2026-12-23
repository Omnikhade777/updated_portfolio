export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
export const SITE_URL = (import.meta.env.VITE_SITE_URL ?? 'http://localhost:5173').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public details?: { path: string; message: string }[] | any) {
    super(message);
  }
  /** Human readable list: field issues when the server sent them, otherwise the message. */
  get lines(): string[] {
    if (Array.isArray(this.details) && this.details.length && this.details[0]?.message) {
      return this.details.map((d: any) => (d.path ? `${d.path}: ${d.message}` : d.message));
    }
    return [this.message];
  }
}

let csrf = '';
export const setCsrf = (t: string) => (csrf = t);
let onUnauthorized: () => void = () => {};
export const setOnUnauthorized = (fn: () => void) => (onUnauthorized = fn);

export async function api<T = any>(method: string, path: string, body?: unknown, opts: { form?: FormData; quiet401?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (csrf) headers['X-CSRF-Token'] = csrf;
  let payload: BodyInit | undefined;
  if (opts.form) payload = opts.form;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/admin${path}`, { method, headers, body: payload, credentials: 'include' });
  } catch {
    throw new ApiError(0, `Cannot reach the API at ${API_URL}. Is the server running and is this origin in CORS_ORIGINS?`);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !opts.quiet401) onUnauthorized();
    const e = data?.error;
    throw new ApiError(res.status, e?.message ?? res.statusText, e?.code, e?.details);
  }
  return data as T;
}

export const get = <T = any>(p: string) => api<T>('GET', p);
export const post = <T = any>(p: string, b?: unknown) => api<T>('POST', p, b ?? {});
export const put = <T = any>(p: string, b: unknown) => api<T>('PUT', p, b);
export const patch = <T = any>(p: string, b: unknown) => api<T>('PATCH', p, b);
export const del = <T = any>(p: string) => api<T>('DELETE', p);
export const upload = <T = any>(p: string, form: FormData, method = 'POST') => api<T>(method, p, undefined, { form });

export interface Media {
  id: string; purpose: string; originalName: string; mimeType: string; sizeBytes: number;
  width: number | null; height: number | null; altText: string; isPrivate: boolean;
  url: string | null; variants: { width: number; url: string }[]; createdAt: string;
}
export const mediaSrc = (m?: { url: string | null; variants?: { width: number; url: string }[] } | null, w = 320) => {
  if (!m?.url) return '';
  const v = (m.variants ?? []).filter((x) => x.width >= w).sort((a, b) => a.width - b.width)[0];
  const u = v?.url ?? m.url;
  return u.startsWith('http') ? u : API_URL + u;
};
export const fileUrl = (id: string) => `${API_URL}/api/admin/media/${id}/file`;
