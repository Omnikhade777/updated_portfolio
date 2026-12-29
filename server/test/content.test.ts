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

describe('seed data', () => {
  it('seeds Om\'s content; placeholder projects are published with no links yet', async () => {
    const p = await portfolio();
    expect(p.profile.fullName).toBe('Om Nikhade');
    expect(p.experiences.map((e: any) => [e.kind, e.durationLabel])).toEqual([['academic', '2 Years'], ['professional', '6 Months']]);
    expect(p.experiences[1].company).toBe('ScaleUp CFO');
    expect(p.experiences[1].caseStudy).toMatchObject({ slug: 'cfo-intent-radar', title: 'CFO Intent Radar' });
    expect(p.experiences[0].caseStudy).toBeNull();
    expect(p.caseStudies[0].title).toBe('CFO Intent Radar');
    expect(p.skillCategories.map((x: any) => x.name)).toEqual(['Frontend', 'Backend', 'Database', 'AI & Automation', 'Tools & DevOps']);
    expect(p.services).toHaveLength(6);
    expect(p.process).toEqual([]); // the "How I work" section is hidden by default (steps are kept in the CMS)
    expect(p.achievements).toHaveLength(2);
    expect(p.projects.map((x: any) => x.name)).toEqual(['SurplusLink', 'Naukari.com', 'Thinkory', 'Manomitra AI']);
    expect(p.projects.map((x: any) => [x.liveUrl, x.caseStudy])).toEqual(Array(4).fill([null, null]));
    const admin = await c.get('/api/admin/projects');
    expect(admin.body.items.map((x: any) => x.name)).toEqual(['SurplusLink', 'Naukari.com', 'Thinkory', 'Manomitra AI']);
    expect(admin.body.items.every((x: any) => x.status === 'PUBLISHED')).toBe(true);
  });
});

describe('project CRUD, publishing and visibility', () => {
  let id: string;
  const demo = async () => (await portfolio()).projects.filter((x: any) => x.slug === 'demo-app');
  it('creates with validation, sanitization and slug generation', async () => {
    const bad = await c.post('/api/admin/projects').send({ name: '' });
    expect(bad.status).toBe(400);
    const badUrl = await c.post('/api/admin/projects').send({ name: 'Bad', githubUrl: 'javascript:alert(1)' });
    expect(badUrl.status).toBe(400);

    const res = await c.post('/api/admin/projects').send({
      name: 'Demo <b>App</b>',
      shortDescription: 'Short <script>alert(1)</script>text',
      description: '<p>Hello <img src=x onerror=alert(1)> <strong>world</strong></p><script>x()</script>',
      features: ['One', 'Two'],
      githubUrl: 'https://github.com/Omnikhade777/demo',
      liveUrl: '',
      projectStatus: 'LIVE',
    });
    expect(res.status).toBe(201);
    id = res.body.id;
    expect(res.body.name).toBe('Demo App');
    expect(res.body.slug).toBe('demo-app');
    expect(res.body.description).not.toMatch(/script|onerror/i);
    expect(res.body.description).toContain('<strong>world</strong>');
    expect(res.body.shortDescription).not.toMatch(/<script/);
    expect(res.body.liveUrl).toBeNull();
    expect(res.body.status).toBe('DRAFT');
  });

  it('draft projects are invisible publicly until published', async () => {
    expect(await demo()).toHaveLength(0);
    expect((await pub().get('/api/public/projects/demo-app')).status).toBe(404);
    await c.post(`/api/admin/projects/${id}/publish`).send({});
    expect(await demo()).toHaveLength(1);
    expect((await pub().get('/api/public/projects/demo-app')).body.name).toBe('Demo App');
  });

  it('unpublish and hide both remove it from the public site', async () => {
    await c.post(`/api/admin/projects/${id}/unpublish`).send({});
    expect(await demo()).toHaveLength(0);
    await c.post(`/api/admin/projects/${id}/publish`).send({});
    await c.patch(`/api/admin/projects/${id}/visibility`).send({ isVisible: false });
    expect(await demo()).toHaveLength(0);
    await c.patch(`/api/admin/projects/${id}/visibility`).send({ isVisible: true });
    expect(await demo()).toHaveLength(1);
  });

  it('updates (partial), persists, and slug stays unique', async () => {
    const up = await c.put(`/api/admin/projects/${id}`).send({ shortDescription: 'Updated', isFeatured: true });
    expect(up.status).toBe(200);
    expect(up.body.isFeatured).toBe(true);
    expect(up.body.name).toBe('Demo App'); // untouched
    expect((await demo())[0].shortDescription).toBe('Updated');
    const again = await c.post('/api/admin/projects').send({ name: 'Demo App' });
    expect(again.body.slug).toBe('demo-app-2');
    await c.del(`/api/admin/projects/${again.body.id}`);
  });

  it('links a case study, exposes it publicly only while that case study is public', async () => {
    const cs = (await portfolio()).caseStudies[0];
    const full = (await c.get('/api/admin/case-studies')).body.items.find((x: any) => x.slug === cs.slug);
    expect((await c.put(`/api/admin/projects/${id}`).send({ caseStudyId: 'nope-not-real' })).status).toBe(400);
    expect((await c.put(`/api/admin/projects/${id}`).send({ caseStudyId: full.id, liveUrl: 'https://example.com/demo' })).status).toBe(200);
    let p = (await demo())[0];
    expect(p.caseStudy).toMatchObject({ slug: cs.slug });
    expect(p.liveUrl).toBe('https://example.com/demo');
    await c.post(`/api/admin/case-studies/${full.id}/unpublish`).send({});
    expect((await demo())[0].caseStudy).toBeNull();
    await c.post(`/api/admin/case-studies/${full.id}/publish`).send({});
    await c.put(`/api/admin/projects/${id}`).send({ caseStudyId: null, liveUrl: null });
    p = (await demo())[0];
    expect(p.caseStudy).toBeNull();
  });

  it('duplicates as an unpublished, non-featured draft', async () => {
    const d = await c.post(`/api/admin/projects/${id}/duplicate`).send({});
    expect(d.status).toBe(201);
    expect(d.body.name).toBe('Demo App (copy)');
    expect(d.body.status).toBe('DRAFT');
    expect(d.body.isFeatured).toBe(false);
    expect(d.body.slug).not.toBe('demo-app');
    await c.del(`/api/admin/projects/${d.body.id}`);
  });

  it('reorders', async () => {
    const list = (await c.get('/api/admin/projects?pageSize=50')).body.items.map((x: any) => x.id) as string[];
    const reversed = [...list].reverse();
    expect((await c.put('/api/admin/projects/reorder').send({ ids: reversed })).status).toBe(200);
    const after = (await c.get('/api/admin/projects?pageSize=50')).body.items.map((x: any) => x.id);
    expect(after).toEqual(reversed);
    expect((await c.put('/api/admin/projects/reorder').send({ ids: ['nope'] })).status).toBe(400);
  });

  it('supports search, filter and pagination', async () => {
    const s = await c.get('/api/admin/projects?q=thinkory');
    expect(s.body.total).toBe(1);
    const f = await c.get('/api/admin/projects?status=PUBLISHED');
    expect(f.body.items.every((x: any) => x.status === 'PUBLISHED')).toBe(true);
    const p = await c.get('/api/admin/projects?page=2&pageSize=2');
    expect(p.body.items).toHaveLength(2);
    expect(p.body.total).toBeGreaterThanOrEqual(5);
  });

  it('deletes and returns 404 afterwards', async () => {
    const tmp = await c.post('/api/admin/projects').send({ name: 'Temp' });
    expect((await c.del(`/api/admin/projects/${tmp.body.id}`)).status).toBe(200);
    expect((await c.get(`/api/admin/projects/${tmp.body.id}`)).status).toBe(404);
  });
});

describe('confidentiality', () => {
  it('a confidential project hides repo/demo/video/media but keeps the note', async () => {
    const m = await c.agent.post('/api/admin/media').set('X-CSRF-Token', c.csrf)
      .field('purpose', 'PROJECT').field('altText', 'shot')
      .attach('file', await (await import('./helpers.js')).png(800, 600), 'shot.png');
    expect(m.status).toBe(201);
    const res = await c.post('/api/admin/projects').send({
      name: 'Secret Thing', status: 'PUBLISHED', isConfidential: true, confidentialNote: 'Internal tool',
      githubUrl: 'https://github.com/x/secret', liveUrl: 'https://secret.example.com', thumbnailId: m.body.id, mediaIds: [m.body.id],
    });
    expect(res.status).toBe(201);
    let p = (await portfolio()).projects.find((x: any) => x.slug === 'secret-thing');
    expect(p.githubUrl).toBeNull();
    expect(p.liveUrl).toBeNull();
    expect(p.thumbnail).toBeNull();
    expect(p.gallery).toEqual([]);
    expect(p.confidentialNote).toBe('Internal tool');
    await c.put(`/api/admin/projects/${res.body.id}`).send({ isConfidential: false });
    p = (await portfolio()).projects.find((x: any) => x.slug === 'secret-thing');
    expect(p.githubUrl).toBe('https://github.com/x/secret');
    expect(p.thumbnail.url).toMatch(/\/media\//);
  });

  it('an experience only links to a case study while that case study is public', async () => {
    const cs = (await c.get('/api/admin/case-studies')).body.items.find((x: any) => x.slug === 'cfo-intent-radar');
    expect((await portfolio()).experiences[1].caseStudy?.slug).toBe('cfo-intent-radar');
    await c.post(`/api/admin/case-studies/${cs.id}/unpublish`);
    expect((await portfolio()).experiences[1].caseStudy).toBeNull();
    await c.post(`/api/admin/case-studies/${cs.id}/publish`);
    expect((await portfolio()).experiences[1].caseStudy?.slug).toBe('cfo-intent-radar');
    const bad = await c.put(`/api/admin/experiences/${(await portfolio()).experiences[0].id}`).send({ caseStudyId: 'nope' });
    expect(bad.status).toBe(400);
  });

  it('the experience and case study seeded as confidential expose only sanitized fields', async () => {
    const p = await portfolio();
    expect(p.experiences[1].isConfidential).toBe(true);
    expect(p.experiences[1].companyUrl).toBeNull();
    expect(p.caseStudies[0].cover).toBeNull();
    expect(p.caseStudies[0].gallery).toEqual([]);
    expect(p.caseStudies[0].confidentialNote).toBeTruthy();
  });
});

describe('skills & categories', () => {
  it('adds a category and skill with an icon, reorders, toggles and removes them', async () => {
    const cat = await c.post('/api/admin/skill-categories').send({ name: 'Mobile' });
    expect(cat.status).toBe(201);
    expect(cat.body.slug).toBe('mobile');
    const sk = await c.post('/api/admin/skills').send({ categoryId: cat.body.id, name: 'React Native', iconKey: 'si:react' });
    expect(sk.status).toBe(201);
    const sk2 = await c.post('/api/admin/skills').send({ categoryId: cat.body.id, name: 'Flutter' });
    expect((await c.post('/api/admin/skills').send({ categoryId: cat.body.id, name: 'Flutter' })).status).toBe(409);
    expect((await c.post('/api/admin/skills').send({ categoryId: 'missing', name: 'X' })).status).toBe(400);

    const shown = () => portfolio().then((p) => p.skillCategories.find((x: any) => x.slug === 'mobile'));
    expect((await shown()).skills.map((x: any) => x.name)).toEqual(['React Native', 'Flutter']);

    await c.put('/api/admin/skills/reorder').send({ ids: [sk2.body.id, sk.body.id] });
    expect((await shown()).skills.map((x: any) => x.name)).toEqual(['Flutter', 'React Native']);

    await c.patch(`/api/admin/skills/${sk2.body.id}/visibility`).send({ isVisible: false });
    expect((await shown()).skills.map((x: any) => x.name)).toEqual(['React Native']);

    // category with skills cannot be deleted without force
    const blocked = await c.del(`/api/admin/skill-categories/${cat.body.id}`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.details.skillCount).toBe(2);
    expect((await c.del(`/api/admin/skill-categories/${cat.body.id}?force=true`)).status).toBe(200);
    expect(await shown()).toBeUndefined();
    expect(await prisma.skill.count({ where: { name: 'Flutter' } })).toBe(0);
  });

  it('links skills to projects, preserves order, and survives skill deletion', async () => {
    const skills = (await c.get('/api/admin/skills?pageSize=100')).body.items as any[];
    const react = skills.find((s) => s.name === 'React.js').id;
    const node = skills.find((s) => s.name === 'Node.js').id;
    const pr = await c.post('/api/admin/projects').send({ name: 'Linked', status: 'PUBLISHED', skillIds: [node, react] });
    expect(pr.body.skillIds).toEqual([node, react]);
    expect((await portfolio()).projects.find((x: any) => x.slug === 'linked').skills.map((s: any) => s.name)).toEqual(['Node.js', 'React.js']);
    expect((await c.post('/api/admin/projects').send({ name: 'BadLink', skillIds: ['nope'] })).status).toBe(400);
    const swapped = await c.put(`/api/admin/projects/${pr.body.id}`).send({ skillIds: [react] });
    expect(swapped.body.skillIds).toEqual([react]);
    await c.del(`/api/admin/skills/${react}`);
    expect((await c.get(`/api/admin/projects/${pr.body.id}`)).body.skillIds).toEqual([]);
  });
});

describe('revision history', () => {
  it('records edits and restores an earlier version, including a deleted item', async () => {
    const created = await c.post('/api/admin/services').send({ title: 'Original title', description: '<p>v1</p>', status: 'PUBLISHED' });
    const id = created.body.id;
    await c.put(`/api/admin/services/${id}`).send({ title: 'Second title' });
    await c.put(`/api/admin/services/${id}`).send({ title: 'Third title' });
    const revs = await c.get(`/api/admin/revisions?entityType=service&entityId=${id}`);
    expect(revs.body.items).toHaveLength(2);
    const first = revs.body.items.find((r: any) => r.snapshot.title === 'Original title');
    const restored = await c.post(`/api/admin/revisions/${first.id}/restore`).send({});
    expect(restored.status).toBe(200);
    expect((await c.get(`/api/admin/services/${id}`)).body.title).toBe('Original title');

    await c.del(`/api/admin/services/${id}`);
    expect((await c.get(`/api/admin/services/${id}`)).status).toBe(404);
    const afterDelete = await c.get(`/api/admin/revisions?entityType=service&entityId=${id}`);
    const del = afterDelete.body.items.find((r: any) => r.label === 'Before delete');
    expect((await c.post(`/api/admin/revisions/${del.id}/restore`).send({})).status).toBe(200);
    expect((await c.get(`/api/admin/services/${id}`)).body.title).toBe('Original title');
  });
});
