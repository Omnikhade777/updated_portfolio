import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { badRequest, notFound } from '../../lib/errors.js';
import { invalidatePublicContent } from '../../lib/content-cache.js';
import { param, parse, wrap } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { recordRevision } from '../revisions/revisions.service.js';
import { BLOCKS, isBlockKey } from './blocks.schemas.js';

async function checkMedia(data: Record<string, unknown>) {
  for (const [k, v] of Object.entries(data)) {
    if (!/MediaId$/.test(k) || !v) continue;
    const m = await prisma.media.findUnique({ where: { id: String(v) } });
    if (!m) throw badRequest(`${k}: media not found`);
    if (m.isPrivate) throw badRequest(`${k}: private media cannot be used here`);
  }
}

const present = (b: { key: string; draftData: unknown; publishedData: unknown; publishedAt: Date | null; updatedAt: Date } | null, key: string) => ({
  key,
  label: BLOCKS[key as keyof typeof BLOCKS].label,
  draft: b?.draftData ?? null,
  published: b?.publishedData ?? null,
  hasUnpublishedChanges: !!b?.draftData && JSON.stringify(b.draftData) !== JSON.stringify(b.publishedData),
  publishedAt: b?.publishedAt ?? null,
  updatedAt: b?.updatedAt ?? null,
});

export const blocksRouter = Router();

blocksRouter.get(
  '/',
  wrap(async (_req, res) => {
    const rows = await prisma.contentBlock.findMany();
    res.json({ items: Object.keys(BLOCKS).map((k) => present(rows.find((r) => r.key === k) ?? null, k)) });
  }),
);

blocksRouter.get(
  '/:key',
  wrap(async (req, res) => {
    const key = param(req, 'key');
    if (!isBlockKey(key)) throw notFound('Unknown content block');
    res.json(present(await prisma.contentBlock.findUnique({ where: { key } }), key));
  }),
);

/** Save a draft. Not visible publicly until published. */
blocksRouter.put(
  '/:key/draft',
  wrap(async (req, res) => {
    const key = param(req, 'key');
    if (!isBlockKey(key)) throw notFound('Unknown content block');
    const data = parse(BLOCKS[key].schema, req.body) as Prisma.InputJsonValue;
    await checkMedia(data as Record<string, unknown>);
    const row = await prisma.contentBlock.upsert({
      where: { key },
      create: { key, draftData: data },
      update: { draftData: data },
    });
    res.json(present(row, key));
  }),
);

blocksRouter.post(
  '/:key/publish',
  wrap(async (req, res) => {
    const key = param(req, 'key');
    if (!isBlockKey(key)) throw notFound('Unknown content block');
    const row = await prisma.contentBlock.findUnique({ where: { key } });
    const source = row?.draftData ?? null;
    if (!source) throw badRequest('Nothing to publish. Save a draft first.');
    const data = BLOCKS[key].schema.parse(source) as Prisma.InputJsonValue;
    const saved = await prisma.$transaction(async (tx) => {
      if (row?.publishedData) await recordRevision('block', key, row.publishedData, 'Before publish', tx);
      return tx.contentBlock.update({
        where: { key },
        data: { publishedData: data, draftData: data, publishedAt: new Date() },
      });
    });
    invalidatePublicContent(`block:${key}`);
    res.json(present(saved, key));
  }),
);

/** Throw away the draft and go back to what is published. */
blocksRouter.post(
  '/:key/discard',
  wrap(async (req, res) => {
    const key = param(req, 'key');
    if (!isBlockKey(key)) throw notFound('Unknown content block');
    const row = await prisma.contentBlock.findUnique({ where: { key } });
    if (!row) throw notFound('Nothing to discard');
    const saved = await prisma.contentBlock.update({ where: { key }, data: { draftData: row.publishedData ?? undefined } });
    res.json(present(saved, key));
  }),
);

/** Unpublish: the public site falls back to "empty" for this block. */
blocksRouter.post(
  '/:key/unpublish',
  wrap(async (req, res) => {
    const key = param(req, 'key');
    if (!isBlockKey(key)) throw notFound('Unknown content block');
    const row = await prisma.contentBlock.findUnique({ where: { key } });
    if (!row) throw notFound();
    if (row.publishedData) await recordRevision('block', key, row.publishedData, 'Before unpublish');
    const saved = await prisma.contentBlock.update({
      where: { key },
      data: { publishedData: Prisma.DbNull, publishedAt: null, draftData: row.draftData ?? row.publishedData ?? undefined },
    });
    invalidatePublicContent(`block:${key}`);
    res.json(present(saved, key));
  }),
);

void z;
