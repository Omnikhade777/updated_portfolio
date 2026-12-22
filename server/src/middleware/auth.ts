import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import { corsOrigins, env, isProd } from '../config/env.js';
import { forbidden, unauthorized } from '../lib/errors.js';
import { wrap } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';

export const COOKIE_NAME = 'om_admin_session';

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');

export interface AdminContext {
  userId: string;
  email: string;
  sessionId: string;
  csrfToken: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    admin?: AdminContext;
  }
}

export function cookieOptions() {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: env.COOKIE_SAMESITE,
    domain: env.COOKIE_DOMAIN,
    path: '/',
  } as const;
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: env.SESSION_TTL_HOURS * 3600_000 });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

/** Authentication: valid, unexpired server-side session. Applied to every /api/admin route except login. */
export const requireAdmin: RequestHandler = wrap(async (req, _res, next) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token || typeof token !== 'string') throw unauthorized();
  const session = await prisma.adminSession.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date()) {
    if (session) await prisma.adminSession.delete({ where: { id: session.id } }).catch(() => {});
    throw unauthorized();
  }
  req.admin = {
    userId: session.userId,
    email: session.user.email,
    sessionId: session.id,
    csrfToken: session.csrfToken,
  };
  if (Date.now() - session.lastUsedAt.getTime() > 5 * 60_000) {
    await prisma.adminSession.update({ where: { id: session.id }, data: { lastUsedAt: new Date() } });
  }
  next();
});

function originAllowed(req: Request): boolean {
  const origin = req.get('origin');
  if (!origin) return true; // non-browser clients; CSRF token is still required
  return corsOrigins.includes(origin);
}

/** CSRF for state-changing admin requests: Origin allow-list + session-bound token in X-CSRF-Token. */
export const requireCsrf: RequestHandler = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (!originAllowed(req)) return next(forbidden('Origin not allowed'));
  const sent = req.get('x-csrf-token') ?? '';
  const expected = req.admin?.csrfToken ?? '';
  const a = Buffer.from(sent);
  const b = Buffer.from(expected);
  if (!expected || a.length !== b.length || !timingSafeEqual(a, b)) return next(forbidden('Invalid CSRF token'));
  next();
};

/** For login (no session yet): reject cross-origin browser POSTs. */
export const requireAllowedOrigin: RequestHandler = (req, _res, next) => {
  if (!originAllowed(req)) return next(forbidden('Origin not allowed'));
  next();
};
