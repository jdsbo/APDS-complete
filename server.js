import { validateEnv } from './src/config/env.js';
const config = validateEnv();  // Fail-fast: throws if PORT invalid, exits before server binds

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { buildCorsOptions } from './src/config/cors.js';
import { apiLimiter } from './src/middleware/rateLimiter.js';
import { errorHandler } from './src/middleware/errorHandler.js';
import { notFoundHandler } from './src/middleware/notFoundHandler.js';
import apiRouter from './src/routes/index.js';
import { httpLogger, logger } from './src/middleware/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.set('trust proxy', 1);

app.use(httpLogger);
// Security middleware temporarily disabled for local development debugging.
// app.use(helmet({ contentSecurityPolicy: false }));
// app.use('/api', cors(buildCorsOptions()));
app.use(cors());  // permissive CORS (any origin) for local dev
app.use('/api', apiLimiter);
// The persona import endpoint handles up to 200 personas per request, which can
// exceed the 10KB default when holdings are included. The import route mounts its
// own express.json({ limit: '500kb' }) — skip global parsing there so the larger
// route-level parser wins.
const defaultJsonParser = express.json({ limit: '10kb' });
app.use((req, res, next) => {
  if (req.method === 'POST' && req.path === '/api/personas/import') return next();
  return defaultJsonParser(req, res, next);
});

// Static asset serving with USE_LEGACY_SPA fallback (D-01 staged flip).
// Default: serve frontend/dist/ (new React+Vite SPA).
// USE_LEGACY_SPA=true: serve public/ (legacy pre-built bundle).
const STATIC_DIR = process.env.USE_LEGACY_SPA === 'true'
  ? path.join(__dirname, 'public')
  : path.join(__dirname, 'frontend', 'dist');

const STATIC_INDEX = path.join(STATIC_DIR, 'index.html');

if (!fs.existsSync(STATIC_INDEX)) {
  logger.warn(
    { STATIC_DIR, USE_LEGACY_SPA: process.env.USE_LEGACY_SPA || 'false' },
    'Static bundle not found — run `npm run build` or set USE_LEGACY_SPA=true to serve public/'
  );
}

app.use(express.static(STATIC_DIR, {
  setHeaders: (res, filePath) => {
    // P-FE-5 cache-bust: index.html must not be cached (entry point that references hashed assets);
    // /assets/* are content-hashed and safe to cache for a year.
    if (filePath.endsWith('index.html')) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      // index.html carries crossorigin="" on every <script type="module"> and
      // <link rel="modulepreload"> tag (Vite default). That forces the browser to
      // dispatch those fetches in CORS mode, which means Chrome performs a full
      // CORS response check and requires Access-Control-Allow-Origin to be present
      // — even for same-origin requests — before it will execute ES modules.
      // CSS is more lenient; JS modules are not. Without this header the JS bundles
      // silently fail despite the server returning HTTP 200.
      //
      // These assets are public, content-hashed, immutable bundles with no secrets.
      // Wildcard origin is safe here. We also override Helmet's default
      // Cross-Origin-Resource-Policy: same-origin → cross-origin so these assets
      // can be safely loaded if the app is later accessed through a proxy or tunnel.
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    }
  }
}));

app.use('/api', apiRouter);

app.get('*', (_req, res) => {
  if (!fs.existsSync(STATIC_INDEX)) {
    return res.status(503).json({
      error: 'Frontend not built',
      hint: 'Run `npm run build` or start with USE_LEGACY_SPA=true'
    });
  }
  res.sendFile(STATIC_INDEX);
});

app.use(notFoundHandler);
app.use(errorHandler);

if (!config.NEWSAPI_KEY) {
  logger.warn('NEWSAPI_KEY not configured — news signals feature will return { signal: "unavailable", reason: "api_key_missing" }');
}

const server = app.listen(config.PORT, () =>
  logger.info({ port: config.PORT }, 'APDS running')
);

function shutdown(signal) {
  logger.info({ signal }, 'Shutdown signal received — draining connections');
  server.close(err => {
    if (err) {
      logger.error({ err }, 'Error during graceful shutdown');
      process.exit(1);
    }
    logger.info('All connections drained — exiting cleanly');
    process.exit(0);
  });

  // Force-exit if drain takes longer than 10 seconds
  // .unref() removes this timer from the event loop so it doesn't prevent clean exit
  setTimeout(() => {
    logger.warn('Graceful shutdown timeout exceeded — forcing exit');
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
