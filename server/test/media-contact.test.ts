import fs from 'node:fs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setTransport } from '../src/lib/mailer.js';
import { prisma } from '../src/lib/prisma.js';
import { adminClient, pdf, png, resetDb, type Admin } from './helpers.js';

let c: Admin;
const pub = () => request(c.app);
const portfolio = async () => (await pub().get('/api/public/portfolio')).body;
const upload = (buf: Buffer, name: string, purpose = 'PROJECT', alt = 'alt text') =>
  c.agent.post('/api/admin/media').set('X-CSRF-Token', c.csrf).field('purpose', purpose).field('altText', alt).attach('file', buf, name);

beforeAll(async () => {
  await resetDb();
  c = await adminClient({ limits: { contact: { windowMs: 60_000, max: 1000 } } });
});
afterAll(() => prisma.$disconnect());

describe('media library', () => {
  let id: string;
  let url: string;

  it('uploads an image, strips it to safe output and creates responsive variants', async () => {
    const res = await upload(await png(2000, 1000), 'hero.png', 'PROFILE', 'Om at a desk');
    expect(res.status).toBe(201);
    id = res.body.id;
    url = res.body.url;
    expect(res.body.width).toBe(2000);
    expect(res.body.altText).toBe('Om at a desk');
    expect(res.body.variants.map((v: any) => v.width)).toEqual([480, 960, 1600]);
    expect(res.body.isPrivate).toBe(false);
    expect(res.body).not.toHaveProperty('storageKey');
  });

  it('serves public media with safe headers, and variants too', async () => {
    const path = new URL(url).pathname;
    const r = await pub().get(path);
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toBe('image/png');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['cache-control']).toMatch(/immutable/);
    const media = (await c.get(`/api/admin/media/${id}`)).body;
    const v = await pub().get(new URL(media.variants[0].url).pathname);
    expect(v.headers['content-type']).toBe('image/webp');
    expect((await pub().get(`/media/${id}/nope.png`)).status).toBe(404);
    expect((await pub().get('/media/../../etc/passwd')).status).toBe(404);
  });

  it('rejects disguised and dangerous files', async () => {
    const exe = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(200, 1)]);
    expect((await upload(exe, 'evil.png')).status).toBe(400);
    expect((await upload(Buffer.from('<?php echo 1; ?>'), 'x.php.png')).status).toBe(400);
    expect((await upload(pdf(), 'doc.pdf', 'PROJECT')).status).toBe(400); // pdf not allowed for project images
    const svgBad = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect((await upload(svgBad, 'a.svg', 'ICON')).status).toBe(400);
    const svgOn = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect/></svg>');
    expect((await upload(svgOn, 'b.svg', 'ICON')).status).toBe(400);
    const svgOk = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>');
    const ok = await upload(svgOk, 'ok.svg', 'ICON');
    expect(ok.status).toBe(201);
    const served = await pub().get(new URL(ok.body.url).pathname);
    expect(served.headers['content-type']).toBe('image/svg+xml');
    expect(served.headers['content-security-policy']).toMatch(/sandbox/);
    expect((await c.agent.post('/api/admin/media').set('X-CSRF-Token', c.csrf).field('purpose', 'PROJECT')).status).toBe(400); // no file
  });

  it('enforces the upload size limit', async () => {
    const big = await png(100, 100);
    const padded = Buffer.concat([big, Buffer.alloc(11 * 1024 * 1024)]);
    expect((await upload(padded, 'big.png')).status).toBe(413);
  });

  it('requires csrf for uploads', async () => {
    const r = await c.agent.post('/api/admin/media').field('purpose', 'PROJECT').attach('file', await png(10, 10), 'a.png');
    expect(r.status).toBe(403);
  });

  it('updates alt text, tracks usage, blocks deleting in-use media, and replace keeps the id', async () => {
    expect((await c.put(`/api/admin/media/${id}`).send({ altText: 'New alt' })).body.altText).toBe('New alt');
    const proj = await c.post('/api/admin/projects').send({ name: 'With image', status: 'PUBLISHED', thumbnailId: id, mediaIds: [id] });
    expect(proj.status).toBe(201);
    const usage = (await c.get(`/api/admin/media/${id}/usage`)).body.usage;
    expect(usage.map((u: any) => u.field).sort()).toEqual(['gallery', 'thumbnail']);
    const del = await c.del(`/api/admin/media/${id}`);
    expect(del.status).toBe(409);

    const before = (await portfolio()).projects.find((x: any) => x.name === 'With image').thumbnail.url;
    const rep = await c.agent.post(`/api/admin/media/${id}/replace`).set('X-CSRF-Token', c.csrf).attach('file', await png(900, 900, '#cc3333'), 'new.png');
    expect(rep.status).toBe(200);
    expect(rep.body.id).toBe(id);
    expect(rep.body.width).toBe(900);
    const after = (await portfolio()).projects.find((x: any) => x.name === 'With image').thumbnail;
    expect(after.url).not.toBe(before); // cache busting
    expect(after.width).toBe(900);
    expect((await pub().get(new URL(before).pathname)).status).toBe(404); // old file is gone
    expect((await pub().get(new URL(after.url).pathname)).status).toBe(200);

    const forced = await c.del(`/api/admin/media/${id}?force=true`);
    expect(forced.status).toBe(200);
    expect((await portfolio()).projects.find((x: any) => x.name === 'With image').thumbnail).toBeNull();
    expect((await pub().get(new URL(after.url).pathname)).status).toBe(404);
    expect(fs.existsSync(process.env.UPLOAD_DIR! + '/' + id)).toBe(false);
  });
});

describe('contact form', () => {
  const valid = { name: 'Priya', email: 'priya@example.com', subject: 'Need an API', inquiryType: 'freelance-project', message: 'I would like a backend built for my store.' };
  const sent: any[] = [];

  it('validates, stores, emails the owner, and records the event', async () => {
    setTransport({ sendMail: async (m: any) => { sent.push(m); return {} as any; } } as any);
    const res = await pub().post('/api/public/contact').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.message).toMatch(/Thanks/);
    const msg = await prisma.contactMessage.findFirstOrThrow();
    expect(msg.notificationStatus).toBe('SENT');
    expect(msg.isRead).toBe(false);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('om.nikhade93226@gmail.com'); // falls back to the contact block email
    expect(sent[0].replyTo).toBe('priya@example.com');
    expect(await prisma.analyticsEvent.count({ where: { type: 'CONTACT_SUBMISSION' } })).toBe(1);
  });

  it('rejects invalid input and unknown inquiry types', async () => {
    const post = (b: object) => pub().post('/api/public/contact').send(b);
    expect((await post({ ...valid, email: 'nope' })).status).toBe(400);
    expect((await post({ ...valid, name: '' })).status).toBe(400);
    expect((await post({ ...valid, message: 'short' })).status).toBe(400);
    expect((await post({ ...valid, inquiryType: 'hack' })).status).toBe(400);
    expect((await post({ ...valid, subject: '' })).status).toBe(400); // subject required by default config
    expect((await post({ ...valid, message: 'x'.repeat(3001) })).status).toBe(400);
  });

  it('strips HTML and header-injection newlines from the subject', async () => {
    sent.length = 0;
    await pub().post('/api/public/contact').send({ ...valid, subject: 'Hi<script>x</script>\r\nBcc: evil@x.com', name: '<b>Bob</b>' });
    const msg = await prisma.contactMessage.findFirstOrThrow({ orderBy: { createdAt: 'desc' } });
    expect(msg.name).toBe('Bob');
    expect(msg.subject).not.toMatch(/[\r\n<]/);
    expect(sent[0].subject).not.toMatch(/[\r\n]/);
  });

  it('honeypot submissions look successful but are not stored', async () => {
    const before = await prisma.contactMessage.count();
    const r = await pub().post('/api/public/contact').send({ ...valid, website: 'http://spam.example' });
    expect(r.status).toBe(201);
    expect(await prisma.contactMessage.count()).toBe(before);
  });

  it('an email failure never loses the message, and can be resent', async () => {
    setTransport({ sendMail: async () => { throw new Error('SMTP down'); } } as any);
    const r = await pub().post('/api/public/contact').send({ ...valid, subject: 'Mail broken' });
    expect(r.status).toBe(201);
    const msg = await prisma.contactMessage.findFirstOrThrow({ where: { subject: 'Mail broken' } });
    expect(msg.notificationStatus).toBe('FAILED');
    setTransport({ sendMail: async () => ({}) } as any);
    const re = await c.post(`/api/admin/messages/${msg.id}/resend-notification`).send({});
    expect(re.body.notificationStatus).toBe('SENT');
  });

  it('without SMTP configured the message is stored and marked skipped', async () => {
    setTransport(null);
    await pub().post('/api/public/contact').send({ ...valid, subject: 'No smtp' });
    expect((await prisma.contactMessage.findFirstOrThrow({ where: { subject: 'No smtp' } })).notificationStatus).toBe('SKIPPED');
  });

  it('is rate limited per client', async () => {
    const app = (await adminClient({ limits: { contact: { windowMs: 60_000, max: 2 } } })).app;
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await request(app).post('/api/public/contact').send({ ...valid, subject: `rl${i}` })).status);
    expect(codes).toEqual([201, 201, 429, 429]);
  });

  it('config is dynamic: custom inquiry types, optional subject, disabling the form', async () => {
    const cfg = (await c.get('/api/admin/settings/contactForm')).body.value;
    await c.put('/api/admin/settings/contactForm').send({ ...cfg, inquiryTypes: [...cfg.inquiryTypes, { value: 'mentoring', label: 'Mentoring' }], subjectRequired: false });
    expect((await portfolio()).contactForm.inquiryTypes.map((t: any) => t.value)).toContain('mentoring');
    expect((await pub().post('/api/public/contact').send({ ...valid, inquiryType: 'mentoring', subject: '' })).status).toBe(201);
    expect((await prisma.contactMessage.findFirstOrThrow({ orderBy: { createdAt: 'desc' } })).subject).toBe('Message from Priya');
    await c.put('/api/admin/settings/contactForm').send({ ...cfg, enabled: false });
    expect((await pub().post('/api/public/contact').send(valid)).status).toBe(404);
    await c.put('/api/admin/settings/contactForm').send(cfg);
    expect((await c.put('/api/admin/settings/contactForm').send({ ...cfg, inquiryTypes: [] })).status).toBe(400);
  });

  it('admin can list, filter, search, read, bulk update and delete messages', async () => {
    const all = await c.get('/api/admin/messages?pageSize=100');
    expect(all.body.total).toBeGreaterThan(3);
    expect(all.body.unread).toBe(all.body.total);
    const one = all.body.items[0];
    expect((await c.patch(`/api/admin/messages/${one.id}`).send({ isRead: true })).body.isRead).toBe(true);
    expect((await c.get('/api/admin/messages?read=false')).body.total).toBe(all.body.total - 1);
    expect((await c.get('/api/admin/messages?q=priya')).body.total).toBeGreaterThan(0);
    expect((await c.get('/api/admin/messages?inquiryType=mentoring')).body.total).toBe(1);
    const ids = all.body.items.slice(0, 2).map((m: any) => m.id);
    expect((await c.post('/api/admin/messages/bulk').send({ ids, action: 'unread' })).body.affected).toBe(2);
    expect((await c.post('/api/admin/messages/bulk').send({ ids, action: 'delete' })).body.affected).toBe(2);
    expect((await c.get(`/api/admin/messages/${ids[0]}`)).status).toBe(404);
  });

  it('notification recipient is configurable and can be disabled', async () => {
    const sentTo: string[] = [];
    setTransport({ sendMail: async (m: any) => { sentTo.push(m.to); return {}; } } as any);
    await c.put('/api/admin/settings/notifications').send({ enabled: true, toEmail: 'me@example.org' });
    await pub().post('/api/public/contact').send({ ...valid, subject: 'to config' });
    expect(sentTo).toEqual(['me@example.org']);
    await c.put('/api/admin/settings/notifications').send({ enabled: false, toEmail: 'me@example.org' });
    await pub().post('/api/public/contact').send({ ...valid, subject: 'disabled' });
    expect(sentTo).toHaveLength(1);
  });
});

describe('resume', () => {
  const up = (buf: Buffer, name = 'resume.pdf') => c.agent.post('/api/admin/resume').set('X-CSRF-Token', c.csrf).attach('file', buf, name);

  it('is unavailable until uploaded', async () => {
    expect((await portfolio()).resume.enabled).toBe(false);
    expect((await pub().get('/api/public/resume/download')).status).toBe(404);
  });

  it('only accepts real PDFs', async () => {
    expect((await up(Buffer.from('not a pdf at all'))).status).toBe(400);
    expect((await up(await png(10, 10), 'resume.pdf')).status).toBe(400);
  });

  it('upload -> preview and download work, downloads are counted, file is not publicly addressable', async () => {
    const r = await up(pdf());
    expect(r.status).toBe(201);
    expect(r.body.file.url).toBeNull();
    const p = (await portfolio()).resume;
    expect(p.enabled).toBe(true);
    expect(p.showPreview).toBe(true);
    const d = await pub().get('/api/public/resume/download');
    expect(d.status).toBe(200);
    expect(d.headers['content-type']).toBe('application/pdf');
    expect(d.headers['content-disposition']).toMatch(/attachment; filename="Om-Nikhade-Resume.pdf"/);
    expect(Buffer.from(d.body).toString('latin1').startsWith('%PDF')).toBe(true);
    const pv = await pub().get('/api/public/resume/preview');
    expect(pv.headers['content-security-policy']).toContain('frame-ancestors');
    expect(pv.headers['x-frame-options']).toBeUndefined(); // so the site can embed the preview
    expect(pv.headers['content-disposition']).toMatch(/^inline/);
    expect((await c.get('/api/admin/resume')).body.downloads).toBe(1); // preview not counted
    const id = (await c.get('/api/admin/resume')).body.file.id;
    const key = (await prisma.media.findUniqueOrThrow({ where: { id } })).storageKey;
    expect((await pub().get(`/media/${key}`)).status).toBe(404); // private
    // a private file cannot be attached to public content
    const proj = await c.post('/api/admin/projects').send({ name: 'x', thumbnailId: id });
    expect(proj.status).toBe(400);
  });

  it('replace keeps one file and removes the old one from storage', async () => {
    const id = (await c.get('/api/admin/resume')).body.file.id;
    const oldKey = (await prisma.media.findUniqueOrThrow({ where: { id } })).storageKey;
    const second = Buffer.concat([pdf(), Buffer.from('% second version\n')]);
    const r = await up(second);
    expect(r.status).toBe(200);
    expect(r.body.file.id).toBe(id);
    expect(await prisma.media.count({ where: { purpose: 'RESUME' } })).toBe(1);
    expect(fs.existsSync(`${process.env.UPLOAD_DIR}/${oldKey}`)).toBe(false);
    expect(Buffer.from((await pub().get('/api/public/resume/download')).body).toString('latin1')).toContain('second version');
  });

  it('can be disabled, with preview toggled, and removed', async () => {
    await c.put('/api/admin/resume/settings').send({ enabled: false });
    expect((await portfolio()).resume.enabled).toBe(false);
    expect((await pub().get('/api/public/resume/download')).status).toBe(404);
    await c.put('/api/admin/resume/settings').send({ enabled: true, showPreview: false, downloadLabel: 'Get my CV' });
    const p = (await portfolio()).resume;
    expect(p.previewUrl).toBeNull();
    expect(p.downloadLabel).toBe('Get my CV');
    expect((await pub().get('/api/public/resume/preview')).status).toBe(404);

    const del = await c.del('/api/admin/resume');
    expect(del.body.file).toBeNull();
    expect((await portfolio()).resume.enabled).toBe(false);
    expect(await prisma.media.count({ where: { purpose: 'RESUME' } })).toBe(0);
  });
});

describe('analytics', () => {
  it('records only the allowed events and aggregates them per day', async () => {
    const t = (event: string) => pub().post('/api/public/track').send({ event });
    expect((await t('github')).status).toBe(204);
    await t('github'); await t('linkedin'); await t('email');
    expect((await t('page_view')).status).toBe(400);
    expect((await t('project_view')).status).toBe(400);
    expect((await t('resume')).status).toBe(400); // resume downloads only count server-side

    const rep = (await c.get('/api/admin/analytics?days=7')).body;
    expect(rep.series).toHaveLength(7);
    expect(rep.totals.GITHUB_CLICK).toBe(2);
    expect(rep.totals.LINKEDIN_CLICK).toBe(1);
    expect(rep.totals.EMAIL_CLICK).toBe(1);
    expect(rep.totals.RESUME_DOWNLOAD).toBe(2); // two real downloads above; previews are not counted
    expect(rep.totals.CONTACT_SUBMISSION).toBeGreaterThan(3);
    expect(rep.series.at(-1).counts.GITHUB_CLICK).toBe(2);
    expect(Object.keys(rep.totals).sort()).toEqual(['CONTACT_SUBMISSION', 'EMAIL_CLICK', 'GITHUB_CLICK', 'LINKEDIN_CLICK', 'RESUME_DOWNLOAD']);
    const cols = await prisma.$queryRaw<{ column_name: string }[]>`SELECT column_name::text AS column_name FROM information_schema.columns WHERE table_name = 'AnalyticsEvent'`;
    expect(cols.map((x) => x.column_name).sort()).toEqual(['createdAt', 'day', 'id', 'type']); // no ip / user agent
  });

  it('tracking is rate limited', async () => {
    const app = (await adminClient({ limits: { track: { windowMs: 60_000, max: 2 } } })).app;
    const codes = [];
    for (let i = 0; i < 3; i++) codes.push((await request(app).post('/api/public/track').send({ event: 'github' })).status);
    expect(codes).toEqual([204, 204, 429]);
  });
});
