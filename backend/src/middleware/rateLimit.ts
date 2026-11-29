import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AppError } from '../lib/errors.js';

export interface RateLimiterOptions {
  limit: number;
  windowMs?: number;
  /** `user` keys by authenticated user id (falls back to IP); use after `requireAuth`. */
  keyBy?: 'ip' | 'user';
  /** Paths that never spend the budget: static assets, health probes and version metadata. */
  skip?: (req: { path?: string }) => boolean;
}

export function createRateLimiter({ limit, windowMs = 60_000, keyBy = 'ip', skip }: RateLimiterOptions): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    // Signed file URLs, health probes and version metadata are not user actions: charging them to the
    // caller's budget let a single gallery page exhaust the minute and answered /health with 429.
    skip: skip ? (req) => skip(req) : undefined,
    keyGenerator: (req) => (keyBy === 'user' && req.user ? `user:${req.user.id}` : (req.ip ?? 'unknown')),
    handler: (_req, _res, next) => {
      next(new AppError('RATE_LIMIT_EXCEEDED', 'Terlalu banyak permintaan, coba lagi sebentar lagi'));
    },
  });
}
