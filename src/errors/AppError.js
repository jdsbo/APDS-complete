// ─── Error Class Hierarchy ───────────────────────────────────────────────────
// Typed error classes for structured error handling across the application.
// Replace brittle string-match error detection (Plan 03 will wire these into routes).

export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404, 'NOT_FOUND');
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed') {
    super(message, 422, 'VALIDATION_ERROR');
  }
}

export class UpstreamError extends AppError {
  constructor(message = 'Upstream service error') {
    super(message, 502, 'UPSTREAM_ERROR');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(message, 403, 'PRESET_IMMUTABLE');
  }
}
