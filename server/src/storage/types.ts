import type { Readable } from 'node:stream';

export interface StorageProvider {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  /** Returns null when the object does not exist. */
  read(key: string): Promise<{ stream: Readable; size?: number } | null>;
  /** Direct public URL if the backend serves objects itself (CDN/public bucket). Null means "serve through the API". */
  publicUrl(key: string): string | null;
}

export const SAFE_KEY = /^[a-zA-Z0-9][a-zA-Z0-9/_.-]*$/;
export function assertSafeKey(key: string) {
  if (!SAFE_KEY.test(key) || key.includes('..') || key.includes('//')) throw new Error('Unsafe storage key');
}
