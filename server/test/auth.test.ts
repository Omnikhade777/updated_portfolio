import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { ADMIN, ORIGIN, adminClient, resetDb } from './helpers.js';

beforeAll(() => resetDb());
afterAll(() => prisma.$disconnect());

describe('admin authentication', () => {
  it('logs in with an HTTP-only, SameSite cookie and returns a csrf token', async () => {
    const res = await request(createApp()).post('/api/admin/auth/login').set('Origin', ORIGIN).send(ADMIN);
    expect(res.status).toBe(200);
    expect(res.body.csrfToken).toBeTruthy();
    const cookie = (res.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('om_admin_session='))!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//);
    // password hash must never be returned
    expect(JSON.stringify(res.body)).not.toMatch(/argon|passwordHash/i);
  });

  it('rejects wrong password and unknown email with the same message', async () => {
    const app = createApp();
    const a = await request(app).post('/api/admin/auth/login').send({ email: ADMIN.email, password: 'nope-nope-nope-1' });
    const b = await request(app).post('/api/admin/auth/login').send({ email: 'x@y.dev', password: 'nope-nope-nope-1' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body.error.message).toBe(b.body.error.message);
  });

  it('rejects login from a foreign origin', async () => {
    const res = await request(createApp()).post('/api/admin/auth/login').set('Origin', 'https://evil.example').send(ADMIN);
    expect(res.status).toBe(403);
  });

  it('protects EVERY admin route without a session', async () => {
    const app = createApp();
    const routes: [string, string][] = [
      ['get', '/api/admin/dashboard'], ['get', '/api/admin/analytics'], ['get', '/api/admin/preview/portfolio'],
      ['get', '/api/admin/blocks'], ['put', '/api/admin/blocks/hero/draft'], ['post', '/api/admin/blocks/hero/publish'],
      ['get', '/api/admin/settings'], ['put', '/api/admin/settings/whatsapp'],
      ['get', '/api/admin/sections'], ['put', '/api/admin/sections/reorder'],
      ['get', '/api/admin/media'], ['post', '/api/admin/media'], ['delete', '/api/admin/media/x'],
      ['get', '/api/admin/resume'], ['post', '/api/admin/resume'], ['delete', '/api/admin/resume'],
      ['get', '/api/admin/messages'], ['delete', '/api/admin/messages/x'], ['get', '/api/admin/revisions'],
      ['get', '/api/admin/projects'], ['post', '/api/admin/projects'], ['put', '/api/admin/projects/x'],
      ['delete', '/api/admin/projects/x'], ['get', '/api/admin/skills'], ['get', '/api/admin/experiences'],
      ['get', '/api/admin/case-studies'], ['get', '/api/admin/services'], ['get', '/api/admin/social-links'],
      ['get', '/api/admin/education'], ['get', '/api/admin/achievements'], ['get', '/api/admin/process-steps'],
      ['get', '/api/admin/testimonials'], ['get', '/api/admin/skill-categories'], ['get', '/api/admin/auth/me'],
      ['post', '/api/admin/auth/change-password'],
    ];
    for (const [m, url] of routes) {
      const res = await (request(app) as any)[m](url).send({});
      expect(res.status, `${m.toUpperCase()} ${url}`).toBe(401);
    }
  });

  it('rejects a forged / unknown session cookie', async () => {
    const res = await request(createApp()).get('/api/admin/dashboard').set('Cookie', 'om_admin_session=forged');
    expect(res.status).toBe(401);
  });

  it('requires a valid CSRF token on writes, and a trusted Origin', async () => {
    const c = await adminClient();
    expect((await c.get('/api/admin/dashboard')).status).toBe(200);
    const noToken = await c.agent.post('/api/admin/projects').set('Origin', ORIGIN).send({ name: 'X' });
    expect(noToken.status).toBe(403);
    const badToken = await c.agent.post('/api/admin/projects').set('X-CSRF-Token', 'wrong').set('Origin', ORIGIN).send({ name: 'X' });
    expect(badToken.status).toBe(403);
    const badOrigin = await c.agent.post('/api/admin/projects').set('X-CSRF-Token', c.csrf).set('Origin', 'https://evil.example').send({ name: 'X' });
    expect(badOrigin.status).toBe(403);
    const ok = await c.post('/api/admin/projects').send({ name: 'CSRF ok' });
    expect(ok.status).toBe(201);
  });

  it('/me restores the csrf token after a page reload and logout kills the session', async () => {
    const c = await adminClient();
    const me = await c.get('/api/admin/auth/me');
    expect(me.body.csrfToken).toBe(c.csrf);
    expect((await c.agent.post('/api/admin/auth/logout')).status).toBe(200);
    expect((await c.get('/api/admin/dashboard')).status).toBe(401);
  });

  it('rate limits login attempts', async () => {
    const app = createApp({ limits: { login: { windowMs: 60_000, max: 3 } } });
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) {
      codes.push((await request(app).post('/api/admin/auth/login').send({ email: ADMIN.email, password: 'wrong-wrong-wrong' })).status);
    }
    expect(codes).toEqual([401, 401, 401, 429, 429]);
  });

  it('locks the account after repeated failures, then blocks even the correct password', async () => {
    await resetDb();
    const app = createApp({ limits: { login: { windowMs: 60_000, max: 1000 } } });
    for (let i = 0; i < 10; i++) await request(app).post('/api/admin/auth/login').send({ email: ADMIN.email, password: 'wrong-wrong-wrong' });
    const res = await request(app).post('/api/admin/auth/login').send(ADMIN);
    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/locked/i);
    await resetDb();
  });

  it('changes the password, ends other sessions and enforces the policy', async () => {
    const a = await adminClient();
    const b = await adminClient();
    expect((await a.post('/api/admin/auth/change-password').send({ currentPassword: 'bad', newPassword: 'a-new-long-passphrase-1' })).status).toBe(401);
    expect((await a.post('/api/admin/auth/change-password').send({ currentPassword: ADMIN.password, newPassword: 'short' })).status).toBe(400);
    const ok = await a.post('/api/admin/auth/change-password').send({ currentPassword: ADMIN.password, newPassword: 'a-new-long-passphrase-1' });
    expect(ok.status).toBe(200);
    expect((await b.get('/api/admin/dashboard')).status).toBe(401); // other session revoked
    expect((await a.get('/api/admin/dashboard')).status).toBe(200); // current kept
    const relog = await request(createApp()).post('/api/admin/auth/login').send({ email: ADMIN.email, password: 'a-new-long-passphrase-1' });
    expect(relog.status).toBe(200);
    await resetDb();
  });

  it('expired sessions are rejected', async () => {
    const c = await adminClient();
    await prisma.adminSession.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await c.get('/api/admin/dashboard')).status).toBe(401);
  });
});
