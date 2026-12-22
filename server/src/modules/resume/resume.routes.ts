import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { invalidatePublicContent } from '../../lib/content-cache.js';
import { badRequest } from '../../lib/errors.js';
import { parse, wrap } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { allKeys, deleteKeys, detectType, presentMedia, PURPOSE_RULES, storeFile } from '../media/media.service.js';
import { saveSetting, getSetting } from '../settings/settings.service.js';
import { SETTINGS } from '../settings/registry.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 } });
export const resumeRouter = Router();

async function status() {
  const s = await getSetting('resume');
  const media = s.mediaId ? await prisma.media.findUnique({ where: { id: s.mediaId } }) : null;
  const downloads = await prisma.analyticsEvent.count({ where: { type: 'RESUME_DOWNLOAD' } });
  return { settings: s, file: media ? presentMedia(media) : null, downloads };
}

resumeRouter.get('/', wrap(async (_req, res) => res.json(await status())));

/** Upload a new resume. If one exists, it is replaced in place (same media id) and the old file removed. */
resumeRouter.post(
  '/',
  upload.single('file'),
  wrap(async (req, res) => {
    if (!req.file) throw badRequest('No file uploaded (field name: "file")');
    if (req.file.size > (PURPOSE_RULES.RESUME.maxMb ?? 10) * 1024 * 1024) throw badRequest('Resume is too large (max 10 MB)');
    const d = await detectType(req.file.buffer, 'RESUME', req.file.originalname);
    const s = await getSetting('resume');
    const existing = s.mediaId ? await prisma.media.findUnique({ where: { id: s.mediaId } }) : null;
    const id = existing?.id ?? randomUUID().replace(/-/g, '').slice(0, 24);
    const stored = await storeFile(id, req.file.buffer, d);
    const data = {
      storageKey: stored.storageKey, mimeType: stored.mimeType, sizeBytes: stored.sizeBytes,
      width: null, height: null, checksum: stored.checksum, variants: [],
      originalName: req.file.originalname.replace(/[\r\n]/g, ' ').slice(0, 200),
    };
    try {
      if (existing) await prisma.media.update({ where: { id }, data });
      else {
        await prisma.media.create({ data: { id, purpose: 'RESUME', isPrivate: true, altText: 'Resume', ...data } });
        await saveSetting('resume', { ...s, mediaId: id });
      }
    } catch (e) {
      await deleteKeys(stored.keys);
      throw e;
    }
    if (existing) {
      const fresh = new Set(stored.keys);
      await deleteKeys(allKeys(existing).filter((k) => !fresh.has(k)));
    }
    invalidatePublicContent('resume');
    res.status(existing ? 200 : 201).json(await status());
  }),
);

/** Toggle visibility, labels, preview, download name. */
resumeRouter.put(
  '/settings',
  wrap(async (req, res) => {
    const cur = await getSetting('resume');
    const patch = parse(SETTINGS.resume.schema.partial().omit({ mediaId: true }), req.body);
    await saveSetting('resume', { ...cur, ...patch });
    invalidatePublicContent('resume');
    res.json(await status());
  }),
);

resumeRouter.delete(
  '/',
  wrap(async (_req, res) => {
    const s = await getSetting('resume');
    if (s.mediaId) {
      const m = await prisma.media.findUnique({ where: { id: s.mediaId } });
      await saveSetting('resume', { ...s, mediaId: null });
      if (m) {
        await prisma.media.delete({ where: { id: m.id } });
        await deleteKeys(allKeys(m));
      }
    }
    invalidatePublicContent('resume');
    res.json(await status());
  }),
);

void z;
