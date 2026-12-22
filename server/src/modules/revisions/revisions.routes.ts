import { Router } from 'express';
import { z } from 'zod';
import { invalidatePublicContent } from '../../lib/content-cache.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { param, parse, wrap } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { BLOCKS, isBlockKey } from '../blocks/blocks.schemas.js';
import { COLLECTIONS } from '../collections/collections.config.js';
import { restoreCollectionItem } from '../collections/collections.routes.js';
import { isSettingKey } from '../settings/registry.js';
import { saveSetting } from '../settings/settings.service.js';
import { recordRevision } from './revisions.service.js';

export const revisionsRouter = Router();

revisionsRouter.get(
  '/',
  wrap(async (req, res) => {
    const q = parse(
      z.object({ entityType: z.string().max(40), entityId: z.string().max(60), limit: z.coerce.number().int().min(1).max(50).default(25) }),
      req.query,
    );
    const items = await prisma.contentRevision.findMany({
      where: { entityType: q.entityType, entityId: q.entityId },
      orderBy: { createdAt: 'desc' },
      take: q.limit,
    });
    res.json({ items });
  }),
);

/** Restoring never publishes by itself for blocks: it replaces the draft. Collection items and settings are restored as-is. */
revisionsRouter.post(
  '/:id/restore',
  wrap(async (req, res) => {
    const rev = await prisma.contentRevision.findUnique({ where: { id: param(req, 'id') } });
    if (!rev) throw notFound('Revision not found');
    const snap = rev.snapshot as any;

    if (rev.entityType === 'block') {
      if (!isBlockKey(rev.entityId)) throw badRequest('Unknown block');
      const data = BLOCKS[rev.entityId].schema.parse(snap);
      const cur = await prisma.contentBlock.findUnique({ where: { key: rev.entityId } });
      if (cur?.draftData) await recordRevision('block', rev.entityId, cur.draftData, 'Before restore');
      await prisma.contentBlock.upsert({
        where: { key: rev.entityId },
        create: { key: rev.entityId, draftData: data as any },
        update: { draftData: data as any },
      });
      return res.json({ ok: true, restoredTo: 'draft', note: 'Review and publish to make it live.' });
    }
    if (rev.entityType === 'setting') {
      if (!isSettingKey(rev.entityId)) throw badRequest('Unknown setting');
      await saveSetting(rev.entityId, snap, 'Before restore');
      invalidatePublicContent(`setting:${rev.entityId}`);
      return res.json({ ok: true, restoredTo: 'live' });
    }
    const def = COLLECTIONS.find((c) => c.entityType === rev.entityType);
    if (!def) throw badRequest('Unsupported entity type');
    const item = await restoreCollectionItem(def, rev.entityId, snap);
    invalidatePublicContent(def.entityType);
    res.json({ ok: true, restoredTo: 'item', item });
  }),
);
