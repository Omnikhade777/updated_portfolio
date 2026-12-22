import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

const KEEP = 25;
type Tx = Prisma.TransactionClient | typeof prisma;

export async function recordRevision(
  entityType: string,
  entityId: string,
  snapshot: unknown,
  label?: string,
  db: Tx = prisma,
) {
  await db.contentRevision.create({
    data: { entityType, entityId, snapshot: snapshot as Prisma.InputJsonValue, label },
  });
  const old = await db.contentRevision.findMany({
    where: { entityType, entityId },
    orderBy: { createdAt: 'desc' },
    skip: KEEP,
    select: { id: true },
  });
  if (old.length) await db.contentRevision.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
}
