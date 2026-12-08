import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { requestId } from './middleware/requestId.js';
import { createApiRouter } from './modules/index.js';
import { initProviders } from './providers/index.js';
import './types/express.js';

/**
 * Paths that must never spend a caller's rate-limit budget: signed file URLs (one page can load a dozen
 * images and each has a fresh token, so they cannot be cached), the health probe used by Docker and
 * monitoring, and version metadata.
 */
const UNMETERED_PATH = /^\/api\/v1\/(health|meta|files)(\/|$)/;

export function createApp(): Express {
  initProviders();

  const app = express();
  app.disable('x-powered-by');
  if (env.TRUST_PROXY > 0) app.set('trust proxy', env.TRUST_PROXY);

  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (req as express.Request).requestId,
      // Only method + path (no query string: signed file tokens travel there) and the status are logged.
      serializers: {
        req: (req: { id?: string; method?: string; url?: string }) => ({
          id: req.id,
          method: req.method,
          url: (req.url ?? '').split('?')[0],
        }),
        // pino-http hands over an already-standardised object; the raw ServerResponse has the real status.
        res: (res: { statusCode?: number | null; raw?: { statusCode?: number } }) => ({
          statusCode: res.raw?.statusCode ?? res.statusCode,
        }),
      },
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
      autoLogging: { ignore: (req) => (req.url ?? '').startsWith('/api/v1/health') },
    }),
  );
  // Google Identity Services loads a script from accounts.google.com and renders the button inside its own
  // frame; the default `script-src 'self'` blocks both, and the login page shows the divider with no button.
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      // The Google sign-in popup (accounts.google.com/gsi/transform) answers through `window.opener`.
      // Helmet's default `same-origin` severs the opener, so the popup opens blank and the button never
      // returns a credential; `same-origin-allow-popups` keeps the opener for popups we open ourselves.
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      contentSecurityPolicy: {
        directives: {
          'script-src': ["'self'", 'https://accounts.google.com'],
          'frame-src': ["'self'", 'https://accounts.google.com'],
          'img-src': ["'self'", 'data:', 'https://*.googleusercontent.com', 'https://www.gstatic.com'],
          'connect-src': ["'self'", 'https://accounts.google.com'],
        },
      },
    }),
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        // Non-browser clients send no Origin header; browsers must come from the allowlist.
        callback(null, !origin || env.CORS_ORIGINS.includes(origin));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id', 'Content-Disposition'],
      maxAge: 600,
    }),
  );
  app.use(createRateLimiter({ limit: env.RATE_LIMIT_PER_MINUTE, skip: (req) => UNMETERED_PATH.test(req.path ?? '') }));
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/v1', createApiRouter());

  /**
   * Single-host deploys (a panel that proxies every path to this process) serve the built SPA from here.
   * When a reverse proxy in front serves the static files instead, SERVE_SPA_DIR is unset and this is skipped.
   */
  if (env.SERVE_SPA_DIR) {
    const root = path.resolve(env.SERVE_SPA_DIR);
    app.use(
      express.static(root, {
        index: false,
        // Hashed Vite assets never change under the same name; everything else keeps an hour.
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    // Client-side routes (/login, /creator/...) all resolve to index.html; /api is never rewritten.
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile(path.join(root, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
