import { env } from '../config/env.js';
import { LocalStorage } from './local.js';
import { S3Storage } from './s3.js';
import type { StorageProvider } from './types.js';

let provider: StorageProvider | null = null;

export function getStorage(): StorageProvider {
  if (provider) return provider;
  if (env.STORAGE_DRIVER === 's3') {
    if (!env.S3_BUCKET) throw new Error('S3_BUCKET is required when STORAGE_DRIVER=s3');
    provider = new S3Storage({
      bucket: env.S3_BUCKET,
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      publicBaseUrl: env.S3_PUBLIC_BASE_URL,
    });
  } else {
    provider = new LocalStorage(env.UPLOAD_DIR);
  }
  return provider;
}

export function setStorage(p: StorageProvider) {
  provider = p;
}

/** Public URL for a non-private media key. */
export function mediaUrl(key: string): string {
  return getStorage().publicUrl(key) ?? `${env.API_PUBLIC_URL.replace(/\/$/, '')}/media/${key}`;
}
