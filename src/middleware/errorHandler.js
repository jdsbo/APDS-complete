// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode ?? 500;
  const isOperational = err.isOperational ?? false;

  // Operational errors (AppError subclasses): safe to expose message and code
  // Non-operational errors (unhandled exceptions): hide internals — D-03
  const message = isOperational ? err.message : 'Internal server error';
  const code = isOperational ? (err.code ?? 'INTERNAL_ERROR') : 'INTERNAL_ERROR';

  const body = { status: statusCode, message, code };

  // Include stack trace only in development — D-03
  if (process.env.NODE_ENV !== 'production') {
    body.stack = err.stack;
  }

  res.status(statusCode).json(body);
}
