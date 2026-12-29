import { logger } from '../../lib/logger.js';
import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { corsOrigins, env } from '../../config/env.js';
import { invalidatePublicContent } from '../../lib/content-cache.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { text } from '../../lib/fields.js';
import { param, parse, wrap } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { getStorage } from '../../storage/index.js';
import {
  allKeys,
  deleteKeys,
  detectType,
  presentMedia,
  PURPOSE_RULES,
  storeFile,
} from './media.service.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 } });
const purposeEnum = z.enum(['PROFILE', 'PROJECT', 'ICON', 'CERTIFICATE', 'RESUME', 'DOCUMENT', 'BRANDING', 'OTHER']);

/** Everything that currently references this media item. */
export async function mediaUsage(id: string) {
  const like = `%"${id}"%`;
  const [projThumb, projMedia, caseCover, caseMedia, skills, certs, docs, avatars, settings, blocks] = await Promise.all([
    prisma.project.findMany({ where: { thumbnailId: id }, select: { id: true, name: true } }),
    prisma.projectMedia.findMany({ where: { mediaId: id }, select: { project: { select: { id: true, name: true } } } }),
    prisma.caseStudy.findMany({ where: { coverMediaId: id }, select: { id: true, title: true } }),
    prisma.caseStudyMedia.findMany({ where: { mediaId: id }, select: { caseStudy: { select: { id: true, title: true } } } }),
    prisma.skill.findMany({ where: { iconMediaId: id }, select: { id: true, name: true } }),
    prisma.achievement.findMany({ where: { certificateId: id }, select: { id: true, title: true } }),
    prisma.achievement.findMany({ where: { documentId: id }, select: { id: true, title: true } }),
    prisma.testimonial.findMany({ where: { avatarId: id }, select: { id: true, authorName: true } }),
    prisma.$queryRaw<{ key: string }[]>`SELECT key FROM "Setting" WHERE value::text LIKE ${like}`,
    prisma.$queryRaw<{ key: string }[]>`SELECT key FROM "ContentBlock" WHERE "draftData"::text LIKE ${like} OR "publishedData"::text LIKE ${like}`,
  ]);
  return [
    ...projThumb.map((p) => ({ type: 'project', id: p.id, label: p.name, field: 'thumbnail' })),
    ...projMedia.map((p) => ({ type: 'project', id: p.project.id, label: p.project.name, field: 'gallery' })),
    ...caseCover.map((c) => ({ type: 'caseStudy', id: c.id, label: c.title, field: 'cover' })),
    ...caseMedia.map((c) => ({ type: 'caseStudy', id: c.caseStudy.id, label: c.caseStudy.title, field: 'gallery' })),
    ...skills.map((s) => ({ type: 'skill', id: s.id, label: s.name, field: 'icon' })),
    ...certs.map((a) => ({ type: 'achievement', id: a.id, label: a.title, field: 'certificate' })),
    ...docs.map((a) => ({ type: 'achievement', id: a.id, label: a.title, field: 'document' })),
    ...avatars.map((t) => ({ type: 'testimonial', id: t.id, label: t.authorName, field: 'avatar' })),
    ...settings.map((s) => ({ type: 'setting', id: s.key, label: s.key, field: 'setting' })),
    ...blocks.map((b) => ({ type: 'block', id: b.key, label: b.key, field: 'block' })),
  ];
}

function requireFile(req: Request) {
  if (!req.file) throw badRequest('No file uploaded (field name: "file")');
  return req.file;
}

function checkSize(purpose: keyof typeof PURPOSE_RULES, size: number) {
  const max = PURPOSE_RULES[purpose].maxMb;
  if (max && size > max * 1024 * 1024) throw badRequest(`File too large for ${purpose} (max ${max} MB)`);
}

const fileName = (n: string) => text(200).parse(n.replace(/[\r\n]/g, ' ')) || 'file';

export const mediaRouter = Router();

mediaRouter.get(
  '/',
  wrap(async (req, res) => {
    const q = parse(
      z.object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(24),
        purpose: purposeEnum.optional(),
        q: z.string().trim().max(100).optional(),
      }),
      req.query,
    );
    const where: any = {};
    if (q.purpose) where.purpose = q.purpose;
    if (q.q) where.OR = [{ originalName: { contains: q.q, mode: 'insensitive' } }, { altText: { contains: q.q, mode: 'insensitive' } }];
    const [total, rows] = await Promise.all([
      prisma.media.count({ where }),
      prisma.media.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    ]);
    res.json({ items: rows.map(presentMedia), total, page: q.page, pageSize: q.pageSize });
  }),
);

mediaRouter.post(
  '/',
  upload.single('file'),
  wrap(async (req, res) => {
    const file = requireFile(req);
    const body = parse(z.object({ purpose: purposeEnum.default('OTHER'), altText: text(300).default('') }), req.body);
    checkSize(body.purpose, file.size);
    const d = await detectType(file.buffer, body.purpose, file.originalname);
    const id = randomUUID().replace(/-/g, '').slice(0, 24);
    const stored = await storeFile(id, file.buffer, d);
    try {
      const row = await prisma.media.create({
        data: {
          id,
          purpose: body.purpose,
          storageKey: stored.storageKey,
          originalName: fileName(file.originalname),
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          width: stored.width,
          height: stored.height,
          altText: body.altText,
          isPrivate: !!PURPOSE_RULES[body.purpose].private,
          checksum: stored.checksum,
          variants: stored.variants,
        },
      });
      res.status(201).json(presentMedia(row));
    } catch (e) {
      await deleteKeys(stored.keys);
      throw e;
    }
  }),
);

mediaRouter.get(
  '/:id',
  wrap(async (req, res) => {
    const row = await prisma.media.findUnique({ where: { id: param(req, 'id') } });
    if (!row) throw notFound('Media not found');
    res.json({ ...presentMedia(row), usage: await mediaUsage(row.id) });
  }),
);

mediaRouter.get(
  '/:id/usage',
  wrap(async (req, res) => {
    const id = param(req, 'id');
    if (!(await prisma.media.findUnique({ where: { id }, select: { id: true } }))) throw notFound('Media not found');
    res.json({ usage: await mediaUsage(id) });
  }),
);

/** Admin-only raw file stream (works for private media like the resume). */
mediaRouter.get(
  '/:id/file',
  wrap(async (req, res) => {
    const row = await prisma.media.findUnique({ where: { id: param(req, 'id') } });
    if (!row) throw notFound('Media not found');
    await streamMedia(res, row.storageKey, row.mimeType, { private: true, name: row.originalName });
  }),
);

mediaRouter.put(
  '/:id',
  wrap(async (req, res) => {
    const id = param(req, 'id');
    const data = parse(z.object({ altText: text(300), originalName: z.string().trim().min(1).max(200).optional() }).partial(), req.body);
    const row = await prisma.media.update({
      where: { id },
      data: { ...(data.altText !== undefined ? { altText: data.altText } : {}), ...(data.originalName ? { originalName: fileName(data.originalName) } : {}) },
    });
    invalidatePublicContent('media');
    res.json(presentMedia(row));
  }),
);

/** Replace the file but keep the same media id, so every place that uses it updates automatically. */
mediaRouter.post(
  '/:id/replace',
  upload.single('file'),
  wrap(async (req, res) => {
    const id = param(req, 'id');
    const current = await prisma.media.findUnique({ where: { id } });
    if (!current) throw notFound('Media not found');
    const file = requireFile(req);
    checkSize(current.purpose, file.size);
    const d = await detectType(file.buffer, current.purpose, file.originalname);
    const stored = await storeFile(id, file.buffer, d);
    let row;
    try {
      row = await prisma.media.update({
        where: { id },
        data: {
          storageKey: stored.storageKey,
          originalName: fileName(file.originalname),
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          width: stored.width,
          height: stored.height,
          checksum: stored.checksum,
          variants: stored.variants,
        },
      });
    } catch (e) {
      await deleteKeys(stored.keys);
      throw e;
    }
    const fresh = new Set(stored.keys);
    await deleteKeys(allKeys(current).filter((k) => !fresh.has(k)));
    invalidatePublicContent('media');
    res.json(presentMedia(row));
  }),
);

mediaRouter.delete(
  '/:id',
  wrap(async (req, res) => {
    const id = param(req, 'id');
    const force = req.query.force === 'true';
    const row = await prisma.media.findUnique({ where: { id } });
    if (!row) throw notFound('Media not found');
    const usage = await mediaUsage(id);
    if (usage.length && !force) {
      throw conflict(`This file is used in ${usage.length} place(s). Remove it there first, or delete with force=true.`, { usage });
    }
    await prisma.$transaction([
      prisma.projectMedia.deleteMany({ where: { mediaId: id } }),
      prisma.caseStudyMedia.deleteMany({ where: { mediaId: id } }),
      prisma.media.delete({ where: { id } }),
    ]);
    // settings / blocks that point at it: clear the reference
    if (usage.some((u) => u.type === 'setting')) await clearSettingRefs(id);
    await deleteKeys(allKeys(row));
    invalidatePublicContent('media');
    res.json({ ok: true });
  }),
);

async function clearSettingRefs(id: string) {
  const rows = await prisma.setting.findMany();
  for (const s of rows) {
    const json = JSON.stringify(s.value);
    if (!json.includes(`"${id}"`)) continue;
    const cleaned = JSON.parse(json.replaceAll(`"${id}"`, 'null'));
    await prisma.setting.update({ where: { key: s.key }, data: { value: cleaned } });
  }
}

const MIME_BY_EXT: Record<string, string> = { webp: 'image/webp' };

export async function streamMedia(
  res: Response,
  key: string,
  mime: string,
  opts: { private?: boolean; name?: string; download?: boolean } = {},
) {
  const obj = await getStorage().read(key);
  if (!obj) throw notFound('File missing from storage');
  const ext = key.split('.').pop() ?? '';
  const type = key.endsWith('.webp') ? MIME_BY_EXT[ext]! : mime;
  res.setHeader('Content-Type', type);
  if (obj.size) res.setHeader('Content-Length', String(obj.size));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (type !== 'application/pdf') {
    // Locks down SVG (and anything unexpected).
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox");
  } else {
    // Chrome's PDF viewer refuses CSP sandbox / object-src 'none'. Allow only our own sites to frame it (resume preview).
    res.setHeader('Content-Security-Policy', `frame-ancestors 'self' ${corsOrigins.join(' ')}`.trim());
    res.removeHeader('X-Frame-Options');
  }
  res.setHeader('Cache-Control', opts.private ? 'private, no-store' : 'public, max-age=31536000, immutable');
  if (opts.name) {
    const safe = opts.name.replace(/[^\w.\- ]/g, '_');
    res.setHeader('Content-Disposition', `${opts.download ? 'attachment' : 'inline'}; filename="${safe}"`);
  }
  obj.stream.on('error', (err) => {
    logger.error({ err, key }, 'media stream failed');
    res.destroy();
  });
  obj.stream.pipe(res);
}
