import request from 'supertest';
import sharp from 'sharp';
import { createApp, type AppOptions } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { seedAdmin, seedContent } from '../prisma/seed.js';
import { setTransport } from '../src/lib/mailer.js';
import { invalidatePublicContent } from '../src/lib/content-cache.js';

export const ADMIN = { email: 'admin@test.dev', password: 'correct-horse-battery-staple' };
export const ORIGIN = 'http://localhost:5173';

const TABLES = [
  'AdminSession', 'AdminUser', 'Setting', 'ContentBlock', 'Section', 'ProjectSkill', 'ExperienceSkill',
  'CaseStudySkill', 'ServiceSkill', 'ProjectMedia', 'CaseStudyMedia', 'Experience', 'CaseStudy', 'Project',
  'Skill', 'SkillCategory', 'Education', 'Achievement', 'Service', 'ProcessStep', 'Testimonial', 'SocialLink',
  'Media', 'ContactMessage', 'AnalyticsEvent', 'ContentRevision',
];

export async function resetDb(withContent = true) {
  await prisma.$executeRawUnsafe(`TRUNCATE ${TABLES.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`);
  if (withContent) {
    await seedAdmin();
    await seedContent();
  }
  setTransport(null);
  invalidatePublicContent('test');
}

export async function adminClient(opts?: AppOptions) {
  const app = createApp(opts);
  const agent = request.agent(app);
  const res = await agent.post('/api/admin/auth/login').set('Origin', ORIGIN).send(ADMIN);
  if (res.status !== 200) throw new Error(`login failed ${res.status} ${JSON.stringify(res.body)}`);
  const csrf: string = res.body.csrfToken;
  const w = (m: 'post' | 'put' | 'patch' | 'delete', url: string) => (agent as any)[m](url).set('X-CSRF-Token', csrf).set('Origin', ORIGIN);
  return {
    app,
    agent,
    csrf,
    get: (url: string) => agent.get(url),
    post: (url: string) => w('post', url),
    put: (url: string) => w('put', url),
    patch: (url: string) => w('patch', url),
    del: (url: string) => w('delete', url),
  };
}
export type Admin = Awaited<ReturnType<typeof adminClient>>;

export const png = (w = 1200, h = 800, color = '#3366cc') =>
  sharp({ create: { width: w, height: h, channels: 3, background: color } }).png().toBuffer();

export const pdf = () =>
  Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
