import { Router } from 'express';
import { z } from 'zod';
import { parse, wrap } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { analyticsReport } from '../analytics/analytics.service.js';
import { blocksRouter } from '../blocks/blocks.routes.js';
import { collectionsRouter } from '../collections/collections.routes.js';
import { messagesRouter } from '../contact/messages.routes.js';
import { mediaRouter } from '../media/media.routes.js';
import { buildPortfolio } from '../public/portfolio.service.js';
import { resumeRouter } from '../resume/resume.routes.js';
import { revisionsRouter } from '../revisions/revisions.routes.js';
import { sectionsRouter } from '../sections/sections.routes.js';
import { settingsRouter } from '../settings/settings.routes.js';
import { getSetting } from '../settings/settings.service.js';

/** Everything mounted here sits behind requireAdmin + requireCsrf (see app.ts). */
export function adminRouter() {
  const r = Router();

  r.get(
    '/dashboard',
    wrap(async (_req, res) => {
      const count = async (model: string) => {
        const d = (prisma as any)[model];
        const [published, draft, hidden] = await Promise.all([
          d.count({ where: { status: 'PUBLISHED', isVisible: true } }),
          d.count({ where: { status: 'DRAFT' } }),
          d.count({ where: { isVisible: false } }),
        ]);
        return { published, draft, hidden };
      };
      const [blocks, unread, totalMessages, failedMail, recent, resume, analytics, content] = await Promise.all([
        prisma.contentBlock.findMany(),
        prisma.contactMessage.count({ where: { isRead: false } }),
        prisma.contactMessage.count(),
        prisma.contactMessage.count({ where: { notificationStatus: 'FAILED' } }),
        prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
        getSetting('resume'),
        analyticsReport(30),
        Promise.all(
          ['project', 'experience', 'caseStudy', 'skill', 'education', 'achievement', 'service', 'processStep', 'testimonial', 'socialLink'].map(
            async (m) => [m, await count(m)] as const,
          ),
        ),
      ]);
      res.json({
        content: Object.fromEntries(content),
        blocksWithUnpublishedChanges: blocks
          .filter((b) => b.draftData && JSON.stringify(b.draftData) !== JSON.stringify(b.publishedData))
          .map((b) => b.key),
        unpublishedBlocks: ['profile', 'hero', 'about', 'contact'].filter((k) => !blocks.find((b) => b.key === k)?.publishedData),
        messages: { unread, total: totalMessages, failedNotifications: failedMail, recent },
        resume: { enabled: resume.enabled, hasFile: !!resume.mediaId },
        analytics: { days: analytics.days, totals: analytics.totals },
      });
    }),
  );

  r.get(
    '/analytics',
    wrap(async (req, res) => {
      const { days } = parse(z.object({ days: z.coerce.number().int().min(1).max(365).default(30) }), req.query);
      res.json(await analyticsReport(days));
    }),
  );

  /** Same shape as the public payload, but with block drafts and DRAFT items included. */
  r.get(
    '/preview/portfolio',
    wrap(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json(await buildPortfolio(true));
    }),
  );

  r.use('/blocks', blocksRouter);
  r.use('/settings', settingsRouter);
  r.use('/sections', sectionsRouter);
  r.use('/media', mediaRouter);
  r.use('/resume', resumeRouter);
  r.use('/messages', messagesRouter);
  r.use('/revisions', revisionsRouter);
  r.use('/', collectionsRouter());
  return r;
}
