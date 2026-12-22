import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import sharp from 'sharp';
import type { MediaPurpose } from '@prisma/client';
import { badRequest } from '../../lib/errors.js';
import { getStorage, mediaUrl } from '../../storage/index.js';

const RASTER = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'image/avif': 'avif', 'image/svg+xml': 'svg', 'application/pdf': 'pdf',
};
const VARIANT_WIDTHS = [480, 960, 1600];

export const PURPOSE_RULES: Record<MediaPurpose, { mimes: string[]; maxMb?: number; private?: boolean }> = {
  PROFILE: { mimes: [...RASTER] },
  PROJECT: { mimes: [...RASTER, 'image/svg+xml'] },
  ICON: { mimes: [...RASTER, 'image/svg+xml'], maxMb: 2 },
  CERTIFICATE: { mimes: [...RASTER, 'application/pdf'] },
  RESUME: { mimes: ['application/pdf'], maxMb: 10, private: true },
  DOCUMENT: { mimes: ['application/pdf'] },
  BRANDING: { mimes: [...RASTER, 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon'], maxMb: 2 },
  OTHER: { mimes: [...RASTER, 'image/svg+xml', 'application/pdf'] },
};

/** SVG can carry script. Reject anything active; media is also served with a locked-down CSP. */
export function assertSafeSvg(buf: Buffer) {
  const s = buf.toString('utf8');
  if (!/<svg[\s>]/i.test(s)) throw badRequest('Not a valid SVG');
  if (/<script|<foreignObject|<iframe|<embed|<object|\son\w+\s*=|javascript:|<!ENTITY|<!DOCTYPE[^>]*\[/i.test(s)) {
    throw badRequest('SVG contains disallowed active content');
  }
}

export interface Detected { mime: string; ext: string }

export async function detectType(buf: Buffer, purpose: MediaPurpose, filename: string): Promise<Detected> {
  const rules = PURPOSE_RULES[purpose];
  let mime: string | undefined = (await fileTypeFromBuffer(buf))?.mime;
  if (!mime) {
    const head = buf.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
    if ((head.startsWith('<?xml') || head.startsWith('<svg')) && /<svg[\s>]/i.test(buf.toString('utf8'))) mime = 'image/svg+xml';
    else if (path.extname(filename).toLowerCase() === '.ico' && buf.length > 4 && buf.readUInt16LE(0) === 0 && buf.readUInt16LE(2) === 1) mime = 'image/x-icon';
  }
  if (!mime || !rules.mimes.includes(mime)) {
    throw badRequest(`File type not allowed for ${purpose}. Allowed: ${rules.mimes.join(', ')}`);
  }
  if (mime === 'image/svg+xml') assertSafeSvg(buf);
  return { mime, ext: EXT[mime] ?? (mime.includes('icon') ? 'ico' : 'bin') };
}

export interface StoredFile {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  checksum: string;
  variants: { width: number; key: string; mimeType: string }[];
  keys: string[];
}

/**
 * Re-encodes raster images (strips EXIF/GPS, applies rotation), writes the original plus webp variants.
 * The key embeds the media id and the content hash so replacing a file busts caches.
 */
export async function storeFile(mediaId: string, buf: Buffer, d: Detected): Promise<StoredFile> {
  const storage = getStorage();
  const checksum = createHash('sha256').update(buf).digest('hex');
  const short = checksum.slice(0, 10);
  const keys: string[] = [];
  let out = buf;
  let width: number | null = null;
  let height: number | null = null;
  const variants: StoredFile['variants'] = [];

  if (RASTER.has(d.mime)) {
    const animated = d.mime === 'image/gif';
    const img = sharp(buf, { animated }).rotate();
    const meta = await sharp(buf).rotate().metadata().catch(() => {
      throw badRequest('Image could not be read');
    });
    width = meta.width ?? null;
    height = meta.height ?? null;
    if (width && height && width * height > 50_000_000) throw badRequest('Image dimensions are too large');
    if (!animated) out = await img.toBuffer(); // re-encode without metadata
    if (!animated) {
      for (const w of VARIANT_WIDTHS) {
        if (width && w >= width) continue;
        const vbuf = await sharp(buf).rotate().resize({ width: w }).webp({ quality: 80 }).toBuffer();
        const key = `${mediaId}/${short}-${w}.webp`;
        await storage.put(key, vbuf, 'image/webp');
        keys.push(key);
        variants.push({ width: w, key, mimeType: 'image/webp' });
      }
    }
  }
  const storageKey = `${mediaId}/${short}.${d.ext}`;
  await storage.put(storageKey, out, d.mime);
  keys.push(storageKey);
  return { storageKey, mimeType: d.mime, sizeBytes: out.length, width, height, checksum, variants, keys };
}

export async function deleteKeys(keys: string[]) {
  const s = getStorage();
  await Promise.all(keys.map((k) => s.delete(k).catch(() => {})));
}

export function allKeys(row: { storageKey: string; variants: unknown }): string[] {
  const v = (row.variants as { key: string }[]) ?? [];
  return [row.storageKey, ...v.map((x) => x.key)];
}

/** Public-facing representation. Private media never gets a URL. */
export function presentMedia(row: any) {
  const variants = (row.variants as { width: number; key: string; mimeType: string }[]) ?? [];
  return {
    id: row.id,
    purpose: row.purpose,
    originalName: row.originalName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    altText: row.altText,
    isPrivate: row.isPrivate,
    url: row.isPrivate ? null : mediaUrl(row.storageKey),
    variants: row.isPrivate ? [] : variants.map((v) => ({ width: v.width, url: mediaUrl(v.key) })),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
