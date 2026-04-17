import { logger } from '../middleware/logger.js';

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode ?? 500;
  const isOperational = err.isOperational ?? false;

  // Operational errors (AppError subclasses): safe to expose message and code
  // Non-operational errors (unhandled exceptions): hide internals — D-03
  const message = isOperational ? err.message : 'Internal server error';
  const code = isOperational ? (err.code ?? 'INTERNAL_ERROR') : 'INTERNAL_ERROR';

  // Use req.log (pino-http child logger) so error log shares correlation ID with access log
  // Fall back to global logger only if req.log unavailable (defensive — should always be set by httpLogger)
  const log = req.log ?? logger;
  log.error({ err, statusCode }, message);

  const body = { status: statusCode, message, code };

  // Include stack trace only in development — D-03
  if (process.env.NODE_ENV !== 'production') {
    body.stack = err.stack;
  }

  res.status(statusCode).json(body);
}
