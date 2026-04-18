import { validateEnv } from './src/config/env.js';
const config = validateEnv();  // Fail-fast: throws if PORT invalid, exits before server binds

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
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
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors(buildCorsOptions()));
app.use('/api', apiLimiter);
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', apiRouter);

app.get('*', (_req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
);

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
