import { z } from 'zod';
import { cleanRich, cleanText } from './sanitize.js';

/** Plain single-line text. HTML is stripped. */
export const text = (max = 200) => z.string().trim().max(max).transform(cleanText);
export const reqText = (max = 200) => z.string().trim().min(1, 'Required').max(max).transform(cleanText);
/** Limited, sanitized HTML for descriptions. */
export const rich = (max = 8000) => z.string().max(max).transform(cleanRich);

const emptyToNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);

/** http(s) URL only. Empty string becomes null. */
export const externalUrl = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .max(500)
    .url()
    .refine((u) => /^https?:\/\//i.test(u), 'Only http(s) URLs are allowed')
    .nullable(),
);

/** Link target: http(s), mailto:, tel:, /path or #anchor. Never javascript:. */
export const linkHref = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(v), 'Use http(s), mailto:, tel:, /path or #anchor');

export const optLinkHref = z.preprocess(emptyToNull, linkHref.nullable());
export const optText = (max = 200) => z.preprocess(emptyToNull, text(max).nullable());
export const iconKey = z.preprocess(
  emptyToNull,
  z.string().trim().max(80).regex(/^[a-z0-9:_-]+$/i, 'Invalid icon key').nullable(),
);
export const mediaId = z.preprocess(emptyToNull, z.string().max(40).nullable());
export const stringList = (maxItems = 30, maxLen = 400) => z.array(reqText(maxLen)).max(maxItems);
export const idList = z.array(z.string().max(40)).max(100);
export const status = z.enum(['DRAFT', 'PUBLISHED']);
