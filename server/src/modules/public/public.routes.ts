import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { cacheGet, cacheSet } from '../../lib/content-cache.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { param, parse, wrap } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { cleanText } from '../../lib/sanitize.js';
import { recordEvent } from '../analytics/analytics.service.js';
import { notifyMessage } from '../contact/contact.service.js';
import { streamMedia } from '../media/media.routes.js';
import { getSetting } from '../settings/settings.service.js';
import { buildPortfolio, siteBaseUrl } from './portfolio.service.js';

async function cachedPortfolio() {
  const hit = cacheGet('portfolio');
  if (hit) return hit;
  return cacheSet('portfolio', await buildPortfolio(false));
}

export function publicRouter(limiters: { contact: import('express').RequestHandler; track: import('express').RequestHandler }) {
  const r = Router();

  r.get(
    '/portfolio',
    wrap(async (req, res) => {
      const e = await cachedPortfolio();
      res.setHeader('ETag', e.etag);
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=300');
      if (req.fresh) return res.status(304).end();
      res.json(e.body);
    }),
  );

  r.get(
    '/version',
    wrap(async (_req, res) => {
      const e = await cachedPortfolio();
      res.setHeader('Cache-Control', 'no-cache');
      res.json({ version: e.version });
    }),
  );

  r.get(
    '/projects',
    wrap(async (_req, res) => {
      res.json({ items: ((await cachedPortfolio()).body as any).projects });
    }),
  );
  r.get(
    '/projects/:slug',
    wrap(async (req, res) => {
      const p = (((await cachedPortfolio()).body as any).projects as any[]).find((x) => x.slug === param(req, 'slug'));
      if (!p) throw notFound('Project not found');
      res.json(p);
    }),
  );
  r.get(
    '/case-studies/:slug',
    wrap(async (req, res) => {
      const c = (((await cachedPortfolio()).body as any).caseStudies as any[]).find((x) => x.slug === param(req, 'slug'));
      if (!c) throw notFound('Case study not found');
      res.json(c);
    }),
  );

  // ---- resume
  async function resumeFile() {
    const s = await getSetting('resume');
    if (!s.enabled || !s.mediaId) throw notFound('Resume is not available');
    const m = await prisma.media.findUnique({ where: { id: s.mediaId } });
    if (!m) throw notFound('Resume is not available');
    return { s, m };
  }
  r.get(
    '/resume/download',
    wrap(async (_req, res) => {
      const { s, m } = await resumeFile();
      // Count only after we know the file exists; never fail the download because analytics failed.
      await recordEvent('RESUME_DOWNLOAD').catch(() => {});
      await streamMedia(res, m.storageKey, m.mimeType, { private: true, name: s.downloadFileName || m.originalName, download: true });
    }),
  );
  r.get(
    '/resume/preview',
    wrap(async (_req, res) => {
      const { s, m } = await resumeFile();
      if (!s.showPreview) throw notFound('Preview is disabled');
      await streamMedia(res, m.storageKey, m.mimeType, { private: true, name: s.downloadFileName || m.originalName });
    }),
  );

  // ---- contact form
  r.post(
    '/contact',
    limiters.contact,
    wrap(async (req, res) => {
      const cfg = await getSetting('contactForm');
      if (!cfg.enabled) throw notFound('The contact form is currently disabled');
      const body = parse(
        z.object({
          name: z.string().trim().min(1).max(100),
          email: z.string().trim().email().max(200),
          subject: z.string().trim().max(200).default(''),
          inquiryType: z.string().trim().max(60),
          message: z.string().trim().min(10).max(cfg.maxMessageLength),
          website: z.string().max(200).optional(), // honeypot
        }),
        req.body,
      );
      // Honeypot: pretend success, store nothing.
      if (body.website) return res.status(201).json({ ok: true, message: cfg.successMessage });
      if (!cfg.inquiryTypes.some((t) => t.value === body.inquiryType)) throw badRequest('Unknown inquiry type');
      const name = cleanText(body.name);
      let subject = cleanText(body.subject).replace(/[\r\n]+/g, ' ');
      if (cfg.showSubject && cfg.subjectRequired && !subject) throw badRequest('Subject is required');
      if (!subject) subject = `Message from ${name}`;
      const msg = await prisma.contactMessage.create({
        data: { name, email: body.email.toLowerCase(), subject, inquiryType: body.inquiryType, message: cleanText(body.message) },
      });
      await recordEvent('CONTACT_SUBMISSION').catch(() => {});
      // Email problems must not make the visitor's submission fail: the message is already saved.
      await notifyMessage(msg.id);
      res.status(201).json({ ok: true, message: cfg.successMessage });
    }),
  );

  // ---- outbound link click tracking (only the three allowed link types)
  r.post(
    '/track',
    limiters.track,
    wrap(async (req, res) => {
      const { event } = parse(z.object({ event: z.enum(['github', 'linkedin', 'email']) }), req.body);
      await recordEvent(({ github: 'GITHUB_CLICK', linkedin: 'LINKEDIN_CLICK', email: 'EMAIL_CLICK' } as const)[event]);
      res.status(204).end();
    }),
  );

  return r;
}

/** Root-level routes: media files, sitemap, robots, health. */
export function rootPublicRouter() {
  const r = Router();

  r.get('/health', wrap(async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  }));

  r.get(
    '/media/*',
    wrap(async (req, res) => {
      const raw = (req.params as any)[0];
      const key = Array.isArray(raw) ? raw.join('/') : String(raw);
      const id = key.split('/')[0]!;
      const m = await prisma.media.findUnique({ where: { id } });
      if (!m || m.isPrivate) throw notFound();
      const variants = (m.variants as { key: string }[]) ?? [];
      if (key !== m.storageKey && !variants.some((v) => v.key === key)) throw notFound();
      await streamMedia(res, key, m.mimeType);
    }),
  );

  r.get(
    '/sitemap.xml',
    wrap(async (_req, res) => {
      const seo = await getSetting('seo');
      const base = siteBaseUrl(seo.canonicalUrl);
      const [projects, cases] = await Promise.all([
        prisma.project.findMany({ where: { status: 'PUBLISHED', isVisible: true, isConfidential: false }, select: { slug: true, updatedAt: true } }),
        prisma.caseStudy.findMany({ where: { status: 'PUBLISHED', isVisible: true }, select: { slug: true, updatedAt: true } }),
      ]);
      const url = (loc: string, d?: Date) => `<url><loc>${loc}</loc>${d ? `<lastmod>${d.toISOString().slice(0, 10)}</lastmod>` : ''}</url>`;
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[
        url(`${base}/`),
        ...projects.map((p) => url(`${base}/projects/${p.slug}`, p.updatedAt)),
        ...cases.map((c) => url(`${base}/case-studies/${c.slug}`, c.updatedAt)),
      ].join('')}</urlset>`;
      res.type('application/xml').send(xml);
    }),
  );

  r.get(
    '/robots.txt',
    wrap(async (_req, res) => {
      const seo = await getSetting('seo');
      const base = siteBaseUrl(seo.canonicalUrl);
      const body = seo.noindex
        ? 'User-agent: *\nDisallow: /\n'
        : `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${base}/sitemap.xml\n`;
      res.type('text/plain').send(body);
    }),
  );

  return r;
}

void env;
