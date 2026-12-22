import { Router } from 'express';
import { z } from 'zod';
import { notFound } from '../../lib/errors.js';
import { param, parse, wrap } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { notifyMessage } from './contact.service.js';

export const messagesRouter = Router();

messagesRouter.get(
  '/',
  wrap(async (req, res) => {
    const q = parse(
      z.object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
        q: z.string().trim().max(100).optional(),
        read: z.enum(['true', 'false']).optional(),
        inquiryType: z.string().max(60).optional(),
        from: z.coerce.date().optional(),
        to: z.coerce.date().optional(),
      }),
      req.query,
    );
    const where: any = {};
    if (q.read) where.isRead = q.read === 'true';
    if (q.inquiryType) where.inquiryType = q.inquiryType;
    if (q.from || q.to) where.createdAt = { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) };
    if (q.q) {
      where.OR = ['name', 'email', 'subject', 'message'].map((f) => ({ [f]: { contains: q.q, mode: 'insensitive' } }));
    }
    const [total, unread, items] = await Promise.all([
      prisma.contactMessage.count({ where }),
      prisma.contactMessage.count({ where: { isRead: false } }),
      prisma.contactMessage.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    ]);
    res.json({ items, total, unread, page: q.page, pageSize: q.pageSize });
  }),
);

messagesRouter.post(
  '/bulk',
  wrap(async (req, res) => {
    const { ids, action } = parse(
      z.object({ ids: z.array(z.string()).min(1).max(200), action: z.enum(['read', 'unread', 'delete']) }),
      req.body,
    );
    const where = { id: { in: ids } };
    const r =
      action === 'delete'
        ? await prisma.contactMessage.deleteMany({ where })
        : await prisma.contactMessage.updateMany({ where, data: { isRead: action === 'read' } });
    res.json({ affected: r.count });
  }),
);

messagesRouter.get(
  '/:id',
  wrap(async (req, res) => {
    const m = await prisma.contactMessage.findUnique({ where: { id: param(req, 'id') } });
    if (!m) throw notFound('Message not found');
    res.json(m);
  }),
);

messagesRouter.patch(
  '/:id',
  wrap(async (req, res) => {
    const { isRead } = parse(z.object({ isRead: z.boolean() }), req.body);
    res.json(await prisma.contactMessage.update({ where: { id: param(req, 'id') }, data: { isRead } }));
  }),
);

messagesRouter.post(
  '/:id/resend-notification',
  wrap(async (req, res) => {
    const id = param(req, 'id');
    if (!(await prisma.contactMessage.findUnique({ where: { id }, select: { id: true } }))) throw notFound('Message not found');
    await notifyMessage(id);
    res.json(await prisma.contactMessage.findUniqueOrThrow({ where: { id } }));
  }),
);

messagesRouter.delete(
  '/:id',
  wrap(async (req, res) => {
    await prisma.contactMessage.delete({ where: { id: param(req, 'id') } });
    res.json({ ok: true });
  }),
);
