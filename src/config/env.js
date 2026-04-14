import dotenv from 'dotenv';

// Load .env file BEFORE validateEnv reads process.env (Pitfall 6: dotenv load order)
dotenv.config();

// ─── Environment Validation ──────────────────────────────────────────────────
// Validates and coerces environment variables at startup.
// Call before any other modules that read process.env.
// Throws a descriptive error if configuration is invalid (fail-fast).

export function validateEnv() {
  const rawPort = process.env.PORT ?? '5000';
  const PORT = parseInt(rawPort, 10);
  if (isNaN(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error(
      `Invalid PORT: "${process.env.PORT}" — must be a number between 1 and 65535`
    );
  }

  const NODE_ENV = process.env.NODE_ENV ?? 'development';
  const LOG_LEVEL = process.env.LOG_LEVEL ?? 'info';
  const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS ?? `http://localhost:${PORT}`;

  // Write validated defaults back so downstream imports see consistent values
  process.env.PORT = String(PORT);
  process.env.NODE_ENV = NODE_ENV;
  process.env.LOG_LEVEL = LOG_LEVEL;
  process.env.ALLOWED_ORIGINS = ALLOWED_ORIGINS;

  return { PORT, NODE_ENV, LOG_LEVEL, ALLOWED_ORIGINS };
}
