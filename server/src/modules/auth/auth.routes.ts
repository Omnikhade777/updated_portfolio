import { hash, verify } from '@node-rs/argon2';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { badRequest, unauthorized } from '../../lib/errors.js';
import { parse, wrap } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import {
  clearSessionCookie,
  COOKIE_NAME,
  newToken,
  requireAdmin,
  requireAllowedOrigin,
  requireCsrf,
  setSessionCookie,
  sha256,
} from '../../middleware/auth.js';

export const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 };
export const hashPassword = (p: string) => hash(p, ARGON);

const MAX_FAILS = 10;
const LOCK_MS = 15 * 60_000;
// Used to keep response timing similar when the email is unknown.
let dummyHash: Promise<string> | undefined;

export function passwordPolicy(pw: string) {
  if (pw.length < 12) throw badRequest('Password must be at least 12 characters');
  if (pw.length > 200) throw badRequest('Password is too long');
}

export function authRouter(loginLimiter: import('express').RequestHandler) {
  const r = Router();

  r.post(
    '/login',
    requireAllowedOrigin,
    loginLimiter,
    wrap(async (req, res) => {
      const { email, password } = parse(
        z.object({ email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(1).max(200) }),
        req.body,
      );
      const user = await prisma.adminUser.findUnique({ where: { email } });
      if (!user) {
        dummyHash ??= hashPassword('dummy-password-for-timing');
        await verify(await dummyHash, password, ARGON).catch(() => false);
        throw unauthorized('Invalid email or password');
      }
      if (user.lockedUntil && user.lockedUntil > new Date()) {
        throw unauthorized('Account temporarily locked. Try again later.');
      }
      const ok = await verify(user.passwordHash, password, ARGON).catch(() => false);
      if (!ok) {
        const fails = user.failedLoginCount + 1;
        await prisma.adminUser.update({
          where: { id: user.id },
          data: fails >= MAX_FAILS
            ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MS) }
            : { failedLoginCount: fails },
        });
        throw unauthorized('Invalid email or password');
      }
      const token = newToken();
      const csrfToken = newToken();
      await prisma.$transaction([
        prisma.adminUser.update({
          where: { id: user.id },
          data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
        }),
        prisma.adminSession.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } }),
        prisma.adminSession.create({
          data: {
            userId: user.id,
            tokenHash: sha256(token),
            csrfToken,
            userAgent: (req.get('user-agent') ?? '').slice(0, 300),
            expiresAt: new Date(Date.now() + env.SESSION_TTL_HOURS * 3600_000),
          },
        }),
      ]);
      setSessionCookie(res, token);
      res.json({ user: { id: user.id, email: user.email }, csrfToken });
    }),
  );

  r.post(
    '/logout',
    wrap(async (req, res) => {
      const token = req.cookies?.[COOKIE_NAME];
      if (typeof token === 'string') {
        await prisma.adminSession.deleteMany({ where: { tokenHash: sha256(token) } });
      }
      clearSessionCookie(res);
      res.json({ ok: true });
    }),
  );

  r.get('/me', requireAdmin, (req, res) => {
    res.json({ user: { id: req.admin!.userId, email: req.admin!.email }, csrfToken: req.admin!.csrfToken });
  });

  r.post(
    '/change-password',
    requireAdmin,
    requireCsrf,
    wrap(async (req, res) => {
      const { currentPassword, newPassword } = parse(
        z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().max(200) }),
        req.body,
      );
      passwordPolicy(newPassword);
      const user = await prisma.adminUser.findUniqueOrThrow({ where: { id: req.admin!.userId } });
      if (!(await verify(user.passwordHash, currentPassword, ARGON).catch(() => false))) {
        throw unauthorized('Current password is incorrect');
      }
      await prisma.$transaction([
        prisma.adminUser.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(newPassword) } }),
        prisma.adminSession.deleteMany({ where: { userId: user.id, NOT: { id: req.admin!.sessionId } } }),
      ]);
      res.json({ ok: true });
    }),
  );

  return r;
}
