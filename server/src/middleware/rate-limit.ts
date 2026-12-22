import rateLimit from 'express-rate-limit';

export interface RateLimitConfig {
  login: { windowMs: number; max: number };
  contact: { windowMs: number; max: number };
  track: { windowMs: number; max: number };
  admin: { windowMs: number; max: number };
  public: { windowMs: number; max: number };
}

export const defaultLimits: RateLimitConfig = {
  login: { windowMs: 15 * 60_000, max: 5 },
  contact: { windowMs: 60 * 60_000, max: 5 },
  track: { windowMs: 60_000, max: 60 },
  admin: { windowMs: 60_000, max: 600 },
  public: { windowMs: 60_000, max: 300 },
};

export function makeLimiter(cfg: { windowMs: number; max: number }, message: string) {
  return rateLimit({
    windowMs: cfg.windowMs,
    limit: cfg.max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: 'rate_limited', message } });
    },
  });
}
