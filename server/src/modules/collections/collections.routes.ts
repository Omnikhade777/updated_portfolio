import { Router } from 'express';
import { z } from 'zod';
import { invalidatePublicContent } from '../../lib/content-cache.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { param, parse, wrap } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { slugify } from '../../lib/sanitize.js';
import { recordRevision } from '../revisions/revisions.service.js';
import { COLLECTIONS, type CollectionDef } from './collections.config.js';

const delegate = (name: string): any => (prisma as any)[name];
const txDelegate = (tx: any, name: string): any => tx[name];

function includeFor(def: CollectionDef) {
  const inc: Record<string, unknown> = {};
  for (const r of def.relations) {
    inc[r.accessor] = {
      orderBy: { sortOrder: 'asc' },
      ...(r.accessor === 'skills' ? { include: { skill: { select: { id: true, name: true, iconKey: true } } } } : {}),
    };
  }
  if (def.model === 'skillCategory') inc._count = { select: { skills: true } };
  return Object.keys(inc).length ? inc : undefined;
}

/** Row as the admin sees it: join tables flattened to skillIds / mediaIds. */
export function toAdmin(def: CollectionDef, row: any) {
  const { skills, media, _count, ...rest } = row;
  const out: Record<string, unknown> = { ...rest };
  for (const r of def.relations) {
    const list = row[r.accessor] as any[];
    out[r.field] = list.map((j) => j[r.childKey]);
    if (r.accessor === 'skills') out.skills = list.map((j) => j.skill);
  }
  if (_count) out.skillCount = _count.skills;
  return out;
}

async function assertMediaExists(ids: string[], tx: any = prisma) {
  if (!ids.length) return;
  const rows = await tx.media.findMany({ where: { id: { in: ids } }, select: { id: true, isPrivate: true } });
  const found = new Set<string>(rows.map((r: any) => r.id));
  const missing = ids.filter((i) => !found.has(i));
  if (missing.length) throw badRequest(`Unknown media id(s): ${missing.join(', ')}`);
  if (rows.some((r: any) => r.isPrivate)) throw badRequest('Private media cannot be attached to public content');
}

async function assertSkillsExist(ids: string[], tx: any = prisma) {
  if (!ids.length) return;
  const n = await tx.skill.count({ where: { id: { in: ids } } });
  if (n !== new Set(ids).size) throw badRequest('One or more skillIds do not exist');
}

async function uniqueSlug(def: CollectionDef, base: string, excludeId?: string) {
  const root = slugify(base);
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const hit = await delegate(def.model).findFirst({
      where: { slug: candidate, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
      select: { id: true },
    });
    if (!hit) return candidate;
  }
  throw conflict('Could not generate a unique slug');
}

async function validateRefs(def: CollectionDef, data: Record<string, any>, tx: any = prisma) {
  const mids = def.mediaFields.map((f) => data[f]).filter(Boolean) as string[];
  if (Array.isArray(data.mediaIds)) mids.push(...data.mediaIds);
  await assertMediaExists([...new Set(mids)], tx);
  if (Array.isArray(data.skillIds)) await assertSkillsExist(data.skillIds, tx);
  if ((def.model === 'experience' || def.model === 'project') && data.caseStudyId) {
    const c = await tx.caseStudy.findUnique({ where: { id: data.caseStudyId } });
    if (!c) throw badRequest('Unknown caseStudyId');
  }
  if (def.model === 'skill' && data.categoryId) {
    const c = await tx.skillCategory.findUnique({ where: { id: data.categoryId } });
    if (!c) throw badRequest('Unknown categoryId');
  }
}

async function setRelations(tx: any, def: CollectionDef, id: string, data: Record<string, any>) {
  for (const r of def.relations) {
    const ids = data[r.field] as string[] | undefined;
    if (ids === undefined) continue;
    const unique = [...new Set(ids)];
    await txDelegate(tx, r.join).deleteMany({ where: { [r.parentKey]: id } });
    if (unique.length) {
      await txDelegate(tx, r.join).createMany({
        data: unique.map((cid, i) => ({ [r.parentKey]: id, [r.childKey]: cid, sortOrder: i })),
      });
    }
  }
}

function splitData(def: CollectionDef, data: Record<string, any>) {
  const rel = new Set(def.relations.map((r) => r.field));
  const scalar: Record<string, any> = {};
  for (const [k, v] of Object.entries(data)) if (!rel.has(k as any) && v !== undefined) scalar[k] = v;
  return scalar;
}

async function nextSortOrder(def: CollectionDef, where: object = {}) {
  const a = await delegate(def.model).aggregate({ _max: { sortOrder: true }, where });
  return (a._max.sortOrder ?? -1) + 1;
}

async function fetchOne(def: CollectionDef, id: string, tx: any = prisma) {
  const row = await txDelegate(tx, def.model).findUnique({ where: { id }, include: includeFor(def) });
  if (!row) throw notFound(`${def.entityType} not found`);
  return row;
}

/** Snapshot used for revisions: scalars plus relation ids, nothing derived. */
function snapshotOf(def: CollectionDef, row: any) {
  const a = toAdmin(def, row) as Record<string, any>;
  delete a.skills;
  delete a.skillCount;
  return a;
}

export function collectionRouter(def: CollectionDef) {
  const r = Router();
  const createSchema = def.schema;
  const updateSchema = def.schema.partial();

  r.get(
    '/',
    wrap(async (req, res) => {
      const q = parse(
        z.object({
          page: z.coerce.number().int().min(1).default(1),
          pageSize: z.coerce.number().int().min(1).max(100).default(20),
          q: z.string().trim().max(100).optional(),
        }),
        req.query,
      );
      const where: Record<string, any> = {};
      if (q.q) where.OR = def.searchFields.map((f) => ({ [f]: { contains: q.q, mode: 'insensitive' } }));
      for (const f of def.filterFields) {
        const v = req.query[f];
        if (typeof v !== 'string' || v === '') continue;
        where[f] = v === 'true' ? true : v === 'false' ? false : v;
      }
      const orderBy = def.orderBy ?? [{ sortOrder: 'asc' }, { createdAt: 'desc' }];
      const [total, rows] = await Promise.all([
        delegate(def.model).count({ where }),
        delegate(def.model).findMany({
          where,
          orderBy,
          skip: (q.page - 1) * q.pageSize,
          take: q.pageSize,
          include: includeFor(def),
        }),
      ]);
      res.json({ items: rows.map((x: any) => toAdmin(def, x)), total, page: q.page, pageSize: q.pageSize });
    }),
  );

  r.post(
    '/',
    wrap(async (req, res) => {
      const data = parse(createSchema, req.body) as Record<string, any>;
      await validateRefs(def, data);
      const scalar = splitData(def, data);
      if (def.slugFrom) scalar.slug = await uniqueSlug(def, scalar.slug ?? scalar[def.slugFrom]);
      const scopeWhere = def.model === 'skill' ? { categoryId: scalar.categoryId } : {};
      scalar.sortOrder = await nextSortOrder(def, scopeWhere);
      const id = await prisma.$transaction(async (tx) => {
        const created = await txDelegate(tx, def.model).create({ data: scalar });
        await setRelations(tx, def, created.id, data);
        return created.id;
      });
      invalidatePublicContent(def.entityType);
      res.status(201).json(toAdmin(def, await fetchOne(def, id)));
    }),
  );

  // --- bulk reorder (must be declared before /:id)
  r.put(
    '/reorder',
    wrap(async (req, res) => {
      const { ids } = parse(z.object({ ids: z.array(z.string()).min(1).max(500) }), req.body);
      if (new Set(ids).size !== ids.length) throw badRequest('ids must be unique');
      const found = await delegate(def.model).count({ where: { id: { in: ids } } });
      if (found !== ids.length) throw badRequest('One or more ids do not exist');
      await prisma.$transaction(
        ids.map((id, i) => delegate(def.model).update({ where: { id }, data: { sortOrder: i } })),
      );
      invalidatePublicContent(`${def.entityType}:reorder`);
      res.json({ ok: true });
    }),
  );

  r.get(
    '/:id',
    wrap(async (req, res) => {
      res.json(toAdmin(def, await fetchOne(def, param(req, 'id'))));
    }),
  );

  r.put(
    '/:id',
    wrap(async (req, res) => {
      const id = param(req, 'id');
      const data = parse(updateSchema, req.body) as Record<string, any>;
      const before = await fetchOne(def, id);
      await validateRefs(def, data);
      const scalar = splitData(def, data);
      if (def.slugFrom && scalar.slug) scalar.slug = await uniqueSlug(def, scalar.slug, id);
      await prisma.$transaction(async (tx) => {
        await recordRevision(def.entityType, id, snapshotOf(def, before), 'Before edit', tx);
        if (Object.keys(scalar).length) await txDelegate(tx, def.model).update({ where: { id }, data: scalar });
        await setRelations(tx, def, id, data);
      });
      invalidatePublicContent(def.entityType);
      res.json(toAdmin(def, await fetchOne(def, id)));
    }),
  );

  r.delete(
    '/:id',
    wrap(async (req, res) => {
      const id = param(req, 'id');
      const force = req.query.force === 'true';
      const before = await fetchOne(def, id);
      if (def.model === 'skillCategory') {
        const n = (before as any)._count.skills as number;
        if (n > 0 && !force) {
          throw conflict(`This category still has ${n} skill(s). Delete them too with force=true, or move them first.`, {
            skillCount: n,
          });
        }
      }
      await prisma.$transaction(async (tx) => {
        await recordRevision(def.entityType, id, snapshotOf(def, before), 'Before delete', tx);
        if (def.model === 'skillCategory') await tx.skill.deleteMany({ where: { categoryId: id } });
        await txDelegate(tx, def.model).delete({ where: { id } });
      });
      invalidatePublicContent(def.entityType);
      res.json({ ok: true });
    }),
  );

  r.post(
    '/:id/duplicate',
    wrap(async (req, res) => {
      const id = param(req, 'id');
      const src = snapshotOf(def, await fetchOne(def, id));
      const { id: _id, createdAt: _c, updatedAt: _u, sortOrder: _s, ...rest } = src;
      const data: Record<string, any> = { ...rest };
      if ('name' in data && def.model === 'skill') data.name = `${data.name} (copy)`;
      else if (def.titleField in data) data[def.titleField] = `${data[def.titleField]} (copy)`;
      if ('status' in data) data.status = 'DRAFT';
      if (def.slugFrom) data.slug = await uniqueSlug(def, `${rest.slug ?? slugify(String(rest[def.titleField]))}-copy`);
      if ('isFeatured' in data) data.isFeatured = false;
      const scalar = splitData(def, data);
      scalar.sortOrder = await nextSortOrder(def, def.model === 'skill' ? { categoryId: scalar.categoryId } : {});
      const newId = await prisma.$transaction(async (tx) => {
        const created = await txDelegate(tx, def.model).create({ data: scalar });
        await setRelations(tx, def, created.id, data);
        return created.id;
      });
      invalidatePublicContent(def.entityType);
      res.status(201).json(toAdmin(def, await fetchOne(def, newId)));
    }),
  );

  const setStatus = (value: 'PUBLISHED' | 'DRAFT') =>
    wrap(async (req, res) => {
      const id = param(req, 'id');
      await fetchOne(def, id);
      await delegate(def.model).update({ where: { id }, data: { status: value } });
      invalidatePublicContent(def.entityType);
      res.json(toAdmin(def, await fetchOne(def, id)));
    });
  r.post('/:id/publish', setStatus('PUBLISHED'));
  r.post('/:id/unpublish', setStatus('DRAFT'));

  r.patch(
    '/:id/visibility',
    wrap(async (req, res) => {
      const id = param(req, 'id');
      const { isVisible } = parse(z.object({ isVisible: z.boolean() }), req.body);
      await fetchOne(def, id);
      await delegate(def.model).update({ where: { id }, data: { isVisible } });
      invalidatePublicContent(def.entityType);
      res.json(toAdmin(def, await fetchOne(def, id)));
    }),
  );

  return r;
}

export function collectionsRouter() {
  const r = Router();
  for (const def of COLLECTIONS) r.use(`/${def.path}`, collectionRouter(def));
  return r;
}

/** Used by the revisions module to restore a snapshot onto a collection item. */
export async function restoreCollectionItem(def: CollectionDef, entityId: string, snapshot: Record<string, any>) {
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = snapshot;
  const parsedRel: Record<string, any> = {};
  for (const rel of def.relations) parsedRel[rel.field] = (rest[rel.field] ?? []).filter(Boolean);
  const scalar = splitData(def, rest);
  // Drop references to media / skills that no longer exist
  for (const f of def.mediaFields) {
    if (scalar[f] && !(await prisma.media.findUnique({ where: { id: scalar[f] } }))) scalar[f] = null;
  }
  if ((def.model === 'experience' || def.model === 'project') && scalar.caseStudyId && !(await prisma.caseStudy.findUnique({ where: { id: scalar.caseStudyId } }))) scalar.caseStudyId = null;
  for (const rel of def.relations) {
    const table = rel.childKey === 'skillId' ? 'skill' : 'media';
    const existing = await delegate(table).findMany({ where: { id: { in: parsedRel[rel.field] } }, select: { id: true } });
    const ok = new Set(existing.map((e: any) => e.id));
    parsedRel[rel.field] = parsedRel[rel.field].filter((i: string) => ok.has(i));
  }
  if (def.slugFrom && scalar.slug) scalar.slug = await uniqueSlug(def, scalar.slug, entityId);
  const exists = await delegate(def.model).findUnique({ where: { id: entityId } });
  await prisma.$transaction(async (tx) => {
    if (exists) {
      await recordRevision(def.entityType, entityId, snapshotOf(def, await fetchOne(def, entityId, tx)), 'Before restore', tx);
      await txDelegate(tx, def.model).update({ where: { id: entityId }, data: scalar });
    } else {
      await txDelegate(tx, def.model).create({ data: { ...scalar, id: entityId } });
    }
    await setRelations(tx, def, entityId, parsedRel);
  });
  return toAdmin(def, await fetchOne(def, entityId));
}
