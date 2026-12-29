import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { adminClient, resetDb, type Admin } from './helpers.js';

let c: Admin;
const pub = () => request(c.app);
const portfolio = async () => (await pub().get('/api/public/portfolio')).body;

beforeAll(async () => {
  await resetDb();
  c = await adminClient();
});
afterAll(() => prisma.$disconnect());

describe('content blocks: draft, preview, publish', () => {
  it('draft is invisible publicly but visible in preview; publish makes it live', async () => {
    const cur = (await c.get('/api/admin/blocks/hero')).body;
    expect(cur.hasUnpublishedChanges).toBe(false);
    const draft = { ...cur.published, headline: 'Draft headline <script>x</script>' };
    const saved = await c.put('/api/admin/blocks/hero/draft').send(draft);
    expect(saved.status).toBe(200);
    expect(saved.body.hasUnpublishedChanges).toBe(true);
    expect(saved.body.draft.headline).toBe('Draft headline');

    expect((await portfolio()).hero.headline).toBe("Hi, I'm Om Nikhade");
    expect((await c.get('/api/admin/preview/portfolio')).body.hero.headline).toBe('Draft headline');

    expect((await c.post('/api/admin/blocks/hero/publish').send({})).status).toBe(200);
    expect((await portfolio()).hero.headline).toBe('Draft headline');
    expect((await c.get('/api/admin/blocks/hero')).body.hasUnpublishedChanges).toBe(false);
  });

  it('validates block payloads and discards drafts', async () => {
    const cur = (await c.get('/api/admin/blocks/hero')).body.published;
    expect((await c.put('/api/admin/blocks/hero/draft').send({ ...cur, headline: '' })).status).toBe(400);
    expect((await c.put('/api/admin/blocks/hero/draft').send({ ...cur, primaryCta: { show: true, label: 'x', href: 'javascript:alert(1)' } })).status).toBe(400);
    expect((await c.put('/api/admin/blocks/nope/draft').send({})).status).toBe(404);
    await c.put('/api/admin/blocks/hero/draft').send({ ...cur, headline: 'Temp' });
    const d = await c.post('/api/admin/blocks/hero/discard').send({});
    expect(d.body.draft.headline).toBe('Draft headline');
    expect(d.body.hasUnpublishedChanges).toBe(false);
  });

  it('keeps revisions and restores an earlier published version as a draft', async () => {
    const revs = (await c.get('/api/admin/revisions?entityType=block&entityId=hero')).body.items;
    expect(revs.length).toBeGreaterThan(0);
    const old = revs.find((r: any) => r.snapshot.headline === "Hi, I'm Om Nikhade");
    const r = await c.post(`/api/admin/revisions/${old.id}/restore`).send({});
    expect(r.body.restoredTo).toBe('draft');
    expect((await portfolio()).hero.headline).toBe('Draft headline'); // not live until published
    await c.post('/api/admin/blocks/hero/publish').send({});
    expect((await portfolio()).hero.headline).toBe("Hi, I'm Om Nikhade");
  });

  it('unpublish removes a block from the public site without breaking it', async () => {
    await c.post('/api/admin/blocks/about/unpublish').send({});
    const p = await portfolio();
    expect(p.about).toBeNull();
    expect(p.hero).toBeTruthy();
    await c.post('/api/admin/blocks/about/publish').send({});
    expect((await portfolio()).about.heading).toBe('About Me');
  });

  it('refuses references to media that does not exist', async () => {
    const cur = (await c.get('/api/admin/blocks/profile')).body.published;
    expect((await c.put('/api/admin/blocks/profile/draft').send({ ...cur, photoMediaId: 'doesnotexist' })).status).toBe(400);
  });
});

describe('dynamic feature settings (WhatsApp)', () => {
  const wa = async () => (await portfolio()).whatsapp;
  it('defaults: enabled, floating, wa.me link built from the number and message', async () => {
    const w = await wa();
    expect(w.enabled).toBe(true);
    expect(w.url).toMatch(/^https:\/\/wa\.me\/919322422586\?text=/);
    expect(w.buttonText).toBe('Chat on WhatsApp');
    expect(w.floating).toBe(true);
  });
  it('number, button text, visibility, placement and destination are all configurable', async () => {
    const cur = (await c.get('/api/admin/settings/whatsapp')).body.value;
    let r = await c.put('/api/admin/settings/whatsapp').send({ ...cur, number: '+44 7700 900123', buttonText: 'Message me', floating: false, showInHero: false });
    expect(r.status).toBe(200);
    let w = await wa();
    expect(w.url).toContain('https://wa.me/447700900123');
    expect(w.buttonText).toBe('Message me');
    expect(w.floating).toBe(false);
    expect(w.showInHero).toBe(false);

    await c.put('/api/admin/settings/whatsapp').send({ ...cur, destination: 'contact-form' });
    w = await wa();
    expect(w.url).toBe('#contact');
    expect(w.external).toBe(false);

    await c.put('/api/admin/settings/whatsapp').send({ ...cur, destination: 'custom', customUrl: 'https://cal.com/om' });
    expect((await wa()).url).toBe('https://cal.com/om');

    await c.put('/api/admin/settings/whatsapp').send({ ...cur, enabled: false });
    expect((await wa())).toEqual({ enabled: false });
  });
  it('rejects bad input', async () => {
    const cur = (await c.get('/api/admin/settings/whatsapp')).body.value;
    expect((await c.put('/api/admin/settings/whatsapp').send({ ...cur, number: '12' })).status).toBe(400);
    expect((await c.put('/api/admin/settings/whatsapp').send({ ...cur, destination: 'javascript' })).status).toBe(400);
    expect((await c.put('/api/admin/settings/whatsapp').send({ ...cur, destination: 'custom', customUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect((await c.put('/api/admin/settings/nonsense').send({})).status).toBe(404);
  });
  it('reset restores defaults and the history can undo a change', async () => {
    await c.post('/api/admin/settings/whatsapp/reset').send({});
    expect((await wa()).enabled).toBe(true);
    const revs = (await c.get('/api/admin/revisions?entityType=setting&entityId=whatsapp')).body.items;
    expect(revs.length).toBeGreaterThan(2);
  });
});

describe('other settings reach the public payload', () => {
  it('availability, announcement, footer, navigation CTA, features, SEO', async () => {
    const put = (k: string, patch: object) =>
      c.get(`/api/admin/settings/${k}`).then((g) => c.put(`/api/admin/settings/${k}`).send({ ...g.body.value, ...patch }));

    expect((await portfolio()).announcement).toBeNull();
    await put('announcement', { enabled: true, text: 'Booking projects for January', linkUrl: '#contact', linkLabel: 'Hire me' });
    expect((await portfolio()).announcement.text).toBe('Booking projects for January');

    await put('availability', { status: 'limited', label: 'Limited availability' });
    expect((await portfolio()).availability.label).toBe('Limited availability');
    await put('availability', { show: false });
    expect((await portfolio()).availability).toBeNull();

    await put('navigation', { cta: { show: true, label: 'Work with me', href: '#contact' } });
    expect((await portfolio()).navigation.cta.label).toBe('Work with me');
    await put('features', { techOrbit: false });
    expect((await portfolio()).features.techOrbit).toBe(false);
    await put('footer', { text: 'Custom footer' });
    expect((await portfolio()).footer.text).toBe('Custom footer');
    await put('site', { copyright: '(c) {year} Om' });
    expect((await portfolio()).site.copyright).toBe(`(c) ${new Date().getFullYear()} Om`);
    await put('seo', { title: 'Custom SEO title', canonicalUrl: 'https://omnikhade.dev/' });
    const p = await portfolio();
    expect(p.seo.title).toBe('Custom SEO title');
    expect(p.seo.jsonLd.name).toBe('Om Nikhade');
    expect(p.seo.jsonLd.sameAs).toContain('https://github.com/Omnikhade777');

    // private settings never leak
    expect(JSON.stringify(p)).not.toMatch(/notifications|toEmail/);
  });
});

describe('sections: visibility and order', () => {
  it('hiding a section removes its content and nav entry; reorder changes order', async () => {
    let p = await portfolio();
    expect(p.navigation.links.map((l: any) => l.href)).toContain('#projects');
    expect(p.services.length).toBe(6);

    await c.patch('/api/admin/sections/services/visibility').send({ isVisible: false });
    p = await portfolio();
    expect(p.services).toEqual([]);
    expect(p.sections.find((s: any) => s.key === 'services')).toBeUndefined();
    expect(p.navigation.links.map((l: any) => l.href)).not.toContain('#services');

    await c.patch('/api/admin/sections/services/visibility').send({ isVisible: true });
    const keys: string[] = (await c.get('/api/admin/sections')).body.items.map((s: any) => s.key);
    const reordered = [...keys.filter((k) => k !== 'contact'), 'contact'].reverse();
    expect((await c.put('/api/admin/sections/reorder').send({ keys: reordered })).status).toBe(200);
    expect((await portfolio()).sections.map((s: any) => s.key)).toEqual(reordered.filter((k) => k !== 'testimonials' && k !== 'process'));
    expect((await c.put('/api/admin/sections/reorder').send({ keys: ['bogus'] })).status).toBe(400);

    await c.put('/api/admin/sections/about').send({ title: 'Who I Am', navLabel: 'Me', showInNav: true, isVisible: true, subtitle: '' });
    p = await portfolio();
    expect(p.sections.find((s: any) => s.key === 'about').title).toBe('Who I Am');
    expect(p.navigation.links.find((l: any) => l.href === '#about').label).toBe('Me');
  });

  it('the site still renders when optional content is empty', async () => {
    for (const t of ['projects', 'experiences', 'case-studies', 'education', 'achievements', 'services', 'process-steps', 'social-links', 'skill-categories']) {
      const items = (await c.get(`/api/admin/${t}?pageSize=100`)).body.items as any[];
      for (const i of items) await c.del(`/api/admin/${t}/${i.id}${t === 'skill-categories' ? '?force=true' : ''}`);
    }
    for (const k of ['hero', 'about', 'contact', 'profile']) await c.post(`/api/admin/blocks/${k}/unpublish`).send({});
    const res = await pub().get('/api/public/portfolio');
    expect(res.status).toBe(200);
    expect(res.body.projects).toEqual([]);
    expect(res.body.hero).toBeNull();
    expect(res.body.skillCategories).toEqual([]);
  });
});

describe('public API caching and seo files', () => {
  it('serves ETag / 304 and refreshes after an admin change', async () => {
    await resetDb();
    c = await adminClient();
    const a = await pub().get('/api/public/portfolio');
    expect(a.headers.etag).toBeTruthy();
    const b = await pub().get('/api/public/portfolio').set('If-None-Match', a.headers.etag!);
    expect(b.status).toBe(304);
    const v1 = (await pub().get('/api/public/version')).body.version;
    const g = await c.get('/api/admin/settings/footer');
    await c.put('/api/admin/settings/footer').send({ ...g.body.value, text: 'changed!' });
    const v2 = (await pub().get('/api/public/version')).body.version;
    expect(v2).not.toBe(v1);
    const d = await pub().get('/api/public/portfolio').set('If-None-Match', a.headers.etag!);
    expect(d.status).toBe(200);
    expect(d.body.footer.text).toBe('changed!');
  });

  it('sitemap and robots are generated and honour noindex', async () => {
    const s = await pub().get('/sitemap.xml');
    expect(s.status).toBe(200);
    expect(s.text).toContain('<urlset');
    expect(s.text).toContain('/case-studies/cfo-intent-radar');
    const r = await pub().get('/robots.txt');
    expect(r.text).toContain('Disallow: /admin');
    expect(r.text).toContain('Sitemap:');
    const g = await c.get('/api/admin/settings/seo');
    await c.put('/api/admin/settings/seo').send({ ...g.body.value, noindex: true });
    expect((await pub().get('/robots.txt')).text).toContain('Disallow: /\n');
  });

  it('public payload contains no admin-only fields', async () => {
    const text = JSON.stringify((await pub().get('/api/public/portfolio')).body);
    for (const bad of ['passwordHash', 'csrfToken', 'draftData', 'storageKey', 'checksum', 'isPrivate', 'notificationStatus']) {
      expect(text, bad).not.toContain(bad);
    }
  });

  it('dashboard summarises state for the admin', async () => {
    const d = (await c.get('/api/admin/dashboard')).body;
    expect(d.content.project.draft).toBe(0);
    expect(d.content.project.published).toBe(4);
    expect(d.messages.unread).toBe(0);
    expect(d.resume.hasFile).toBe(false);
  });
});
