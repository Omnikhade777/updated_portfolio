import { createHash } from 'node:crypto';
import { env } from '../config/env.js';
import { logger } from './logger.js';

type Entry = { body: unknown; etag: string; version: string; at: number };
const TTL_MS = 60_000;
let cache = new Map<string, Entry>();

export function cacheGet(key: string): Entry | undefined {
  const e = cache.get(key);
  if (e && Date.now() - e.at < TTL_MS) return e;
  return undefined;
}

export function cacheSet(key: string, body: unknown): Entry {
  const json = JSON.stringify(body);
  const hash = createHash('sha1').update(json).digest('hex');
  const e = { body, etag: `"${hash}"`, version: hash.slice(0, 12), at: Date.now() };
  cache.set(key, e);
  return e;
}

/** Call after any admin write that can change public content. */
export function invalidatePublicContent(reason: string) {
  cache = new Map();
  if (!env.REVALIDATE_WEBHOOK_URL) return;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 5000);
  fetch(env.REVALIDATE_WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(env.REVALIDATE_WEBHOOK_SECRET ? { 'x-webhook-secret': env.REVALIDATE_WEBHOOK_SECRET } : {}),
    },
    body: JSON.stringify({ event: 'content.changed', reason, at: new Date().toISOString() }),
    signal: ctl.signal,
  })
    .catch((err) => logger.warn({ err: String(err) }, 'revalidate webhook failed'))
    .finally(() => clearTimeout(t));
}
