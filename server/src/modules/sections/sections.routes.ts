import { Router } from 'express';
import { z } from 'zod';
import { invalidatePublicContent } from '../../lib/content-cache.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { optText, reqText, text } from '../../lib/fields.js';
import { param, parse, wrap } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';

/** Keys map to components in the public site, so they are fixed. Titles, order, visibility and nav are editable. */
export const SECTION_DEFAULTS = [
  { key: 'hero', title: 'Home', navLabel: 'Home', showInNav: false },
  { key: 'about', title: 'About Me', navLabel: 'About', showInNav: true },
  { key: 'skills', title: 'Tech Stack & Skills', subtitle: 'Technologies I work with', navLabel: 'Skills', showInNav: true },
  { key: 'services', title: 'Freelance Services', subtitle: 'Complete applications, built and maintained', navLabel: 'Services', showInNav: true },
  { key: 'experience', title: 'Work Experience', navLabel: 'Experience', showInNav: true },
  { key: 'caseStudies', title: 'Featured Case Study', navLabel: 'Case Study', showInNav: false },
  { key: 'projects', title: 'Projects', subtitle: 'Things I have built', navLabel: 'Projects', showInNav: true },
  { key: 'process', title: 'How I Work', subtitle: 'From the first call to long-term maintenance', navLabel: 'Process', showInNav: false, isVisible: false },
  { key: 'education', title: 'Education', navLabel: 'Education', showInNav: false },
  { key: 'achievements', title: 'Achievements & Recognition', navLabel: 'Achievements', showInNav: false },
  { key: 'testimonials', title: 'Testimonials', navLabel: 'Testimonials', showInNav: false, isVisible: false },
  { key: 'contact', title: 'Contact', subtitle: "Let's build something", navLabel: 'Contact', showInNav: true },
] as const;
export const SECTION_KEYS: string[] = SECTION_DEFAULTS.map((s) => s.key);

const update = z.object({
  title: reqText(120),
  subtitle: optText(240),
  navLabel: reqText(40),
  showInNav: z.boolean(),
  isVisible: z.boolean(),
  config: z.record(z.unknown()).default({}),
});

export const sectionsRouter = Router();

sectionsRouter.get(
  '/',
  wrap(async (_req, res) => {
    res.json({ items: await prisma.section.findMany({ orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }] }) });
  }),
);

sectionsRouter.put(
  '/reorder',
  wrap(async (req, res) => {
    const { keys } = parse(z.object({ keys: z.array(z.string()).min(1).max(50) }), req.body);
    if (new Set(keys).size !== keys.length || keys.some((k) => !SECTION_KEYS.includes(k))) {
      throw badRequest('keys must be unique, known section keys');
    }
    await prisma.$transaction(keys.map((key, i) => prisma.section.update({ where: { key }, data: { sortOrder: i } })));
    invalidatePublicContent('sections');
    res.json({ items: await prisma.section.findMany({ orderBy: { sortOrder: 'asc' } }) });
  }),
);

sectionsRouter.put(
  '/:key',
  wrap(async (req, res) => {
    const key = param(req, 'key');
    if (!SECTION_KEYS.includes(key)) throw notFound('Unknown section');
    const d = parse(update, req.body);
    const row = await prisma.section.update({ where: { key }, data: d as any });
    invalidatePublicContent(`section:${key}`);
    res.json(row);
  }),
);

sectionsRouter.patch(
  '/:key/visibility',
  wrap(async (req, res) => {
    const key = param(req, 'key');
    if (!SECTION_KEYS.includes(key)) throw notFound('Unknown section');
    const { isVisible } = parse(z.object({ isVisible: z.boolean() }), req.body);
    const row = await prisma.section.update({ where: { key }, data: { isVisible } });
    invalidatePublicContent(`section:${key}`);
    res.json(row);
  }),
);

void text;
