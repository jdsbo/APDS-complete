import dotenv from 'dotenv';

// Load .env file BEFORE validateEnv reads process.env (Pitfall 6: dotenv load order)
dotenv.config();

// ─── Environment Validation ──────────────────────────────────────────────────
// Validates and coerces environment variables at startup.
// Call before any other modules that read process.env.
// Throws a descriptive error if configuration is invalid (fail-fast).

function parseIntEnv(name, rawValue, defaultValue, { min, max } = {}) {
  if (rawValue === undefined || rawValue === '') return defaultValue;
  const n = parseInt(rawValue, 10);
  if (isNaN(n)) {
    throw new Error(`Invalid ${name}: "${rawValue}" — must be an integer`);
  }
  if (min !== undefined && n < min) {
    throw new Error(`Invalid ${name}: ${n} — must be >= ${min}`);
  }
  if (max !== undefined && n > max) {
    throw new Error(`Invalid ${name}: ${n} — must be <= ${max}`);
  }
  return n;
}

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

  // ─── Phase 7 v2.0 additions ──────────────────────────────────────────────
  const NEWSAPI_KEY = process.env.NEWSAPI_KEY; // optional — news features degrade gracefully if absent

  // W-4 revision: runs ceiling lowered from 10000 → 2000 to prevent CPU-budget exhaustion attacks.
  const SIMULATION_RUNS = parseIntEnv('SIMULATION_RUNS', process.env.SIMULATION_RUNS, 1000, { min: 100, max: 2000 });
  const NEWS_CACHE_TTL_MS = parseIntEnv('NEWS_CACHE_TTL_MS', process.env.NEWS_CACHE_TTL_MS, 30 * 60 * 1000, { min: 60_000, max: 24 * 60 * 60 * 1000 }); // 30 min default, 1 min – 24 h bounds
  const NEWS_DAILY_LIMIT = parseIntEnv('NEWS_DAILY_LIMIT', process.env.NEWS_DAILY_LIMIT, 95, { min: 1, max: 100 }); // NewsAPI free tier is 100/day
  // HISTORICAL_CACHE_TTL_MS (per revision B-5 naming) — gates 5yr historical data cache, NOT forecast-result caching (deferred to Phase 8+)
  const HISTORICAL_CACHE_TTL_MS = parseIntEnv('HISTORICAL_CACHE_TTL_MS', process.env.HISTORICAL_CACHE_TTL_MS, 24 * 60 * 60 * 1000, { min: 60_000, max: 7 * 24 * 60 * 60 * 1000 }); // 24h default, 1 min – 1 week bounds

  return {
    PORT, NODE_ENV, LOG_LEVEL, ALLOWED_ORIGINS,
    NEWSAPI_KEY, SIMULATION_RUNS, NEWS_CACHE_TTL_MS, NEWS_DAILY_LIMIT, HISTORICAL_CACHE_TTL_MS,
  };
}
