import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { corsOrigins, env } from './config/env.js';
import { logger } from './lib/logger.js';
import { requireAdmin, requireCsrf } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { defaultLimits, makeLimiter, type RateLimitConfig } from './middleware/rate-limit.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { publicRouter, rootPublicRouter } from './modules/public/public.routes.js';

export interface AppOptions {
  limits?: Partial<RateLimitConfig>;
}

export function createApp(opts: AppOptions = {}) {
  const limits: RateLimitConfig = { ...defaultLimits, ...opts.limits };
  const app = express();
  app.disable('x-powered-by');
  const tp = env.TRUST_PROXY;
  app.set('trust proxy', /^\d+$/.test(tp) ? Number(tp) : tp === 'true' ? true : tp);

  app.use(pinoHttp({ logger, autoLogging: env.NODE_ENV !== 'test' }));
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin(origin, cb) {
        // Same-origin / server-to-server requests have no Origin header.
        if (!origin || corsOrigins.includes(origin)) return cb(null, true);
        cb(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
      maxAge: 600,
    }),
  );
  app.use(express.json({ limit: '256kb' }));
  app.use(cookieParser());

  app.use(rootPublicRouter());

  app.use(
    '/api/public',
    makeLimiter(limits.public, 'Too many requests'),
    publicRouter({
      contact: makeLimiter(limits.contact, 'Too many messages sent. Please try again later.'),
      track: makeLimiter(limits.track, 'Too many requests'),
    }),
  );

  app.use('/api/admin/auth', authRouter(makeLimiter(limits.login, 'Too many login attempts. Try again in 15 minutes.')));
  // Every other admin route: authenticated session + CSRF on writes. Nothing below is reachable without both.
  app.use('/api/admin', makeLimiter(limits.admin, 'Too many requests'), requireAdmin, requireCsrf, adminRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
