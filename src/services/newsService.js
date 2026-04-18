// ─── News Service ────────────────────────────────────────────────────────────
// Native-fetch NewsAPI.org integration with in-memory cache + daily budget.
//
// P-NW-1: 100/day free tier — cache 30 min per ticker + 95/100 daily ceiling.
// P-NW-2: Ticker disambiguation via `${ticker} OR "${companyName}"` query.
// P-NW-3: Response envelope includes fetchedAt, ttlSeconds, stale, available.
// P-NW-6: Missing NEWSAPI_KEY → fail-soft { available: false, reason: 'api_key_missing' }.
// P-NW-7: Caller (signalService) adds disclaimer to every outgoing envelope.
//
// W-6 revision: __testSetBudget and __testResetCache are PRODUCTION-GATED — they throw
// unless NODE_ENV is 'test' or 'development'. Callers accidentally reaching these in
// production will get a clear error instead of silently corrupting state.

import { logger } from '../middleware/logger.js';
import { COMPANY_NAMES } from '../config/constants.js';
import { validateEnv } from '../config/env.js';

const NEWSAPI_BASE = 'https://newsapi.org/v2/everything';
const PAGE_SIZE = 20;

// Module-scoped state: in-memory per-ticker cache + daily budget counter
// Cache: Map<ticker, { articles, fetchedAt (ms) }>
const cache = new Map();

let budget = {
  used: 0,
  date: currentUtcDateString(),
};

function currentUtcDateString() {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function maybeResetBudgetForNewUtcDay() {
  const today = currentUtcDateString();
  if (budget.date !== today) {
    budget = { used: 0, date: today };
  }
}

export function getBudgetStatus() {
  maybeResetBudgetForNewUtcDay();
  return { used: budget.used, date: budget.date };
}

export function resetBudget() {
  budget = { used: 0, date: currentUtcDateString() };
}

// W-6 revision: gate test helpers behind NODE_ENV to prevent production state corruption.
// Allowed envs: 'test', 'development'. Any other value (production / undefined / etc.) throws.
function assertTestEnv(fnName) {
  if (process.env.NODE_ENV !== 'test' && process.env.NODE_ENV !== 'development') {
    throw new Error(
      `${fnName}: test helper not available in production (NODE_ENV=${process.env.NODE_ENV ?? 'undefined'})`
    );
  }
}

// TEST HELPER — only callable when NODE_ENV is 'test' or 'development'.
export function __testSetBudget(n) {
  assertTestEnv('__testSetBudget');
  budget = { used: n, date: currentUtcDateString() };
}

// TEST HELPER — only callable when NODE_ENV is 'test' or 'development'.
export function __testResetCache() {
  assertTestEnv('__testResetCache');
  cache.clear();
  budget = { used: 0, date: currentUtcDateString() };
}

function buildQuery(ticker) {
  const companyName = COMPANY_NAMES[ticker] ?? ticker;
  return `${ticker} OR "${companyName}"`;
}

function normalizeArticle(a) {
  return {
    source: a?.source?.name ?? 'Unknown',
    title: a?.title ?? '',
    url: a?.url ?? '',
    publishedAt: a?.publishedAt ?? null,
    snippet: a?.description ?? a?.content ?? '',
  };
}

function tryValidateEnv() {
  try { return validateEnv(); } catch { return null; }
}

/**
 * Fetch financial news for a single ticker.
 * Always returns an envelope — never throws for operational conditions.
 * @param {string} ticker
 * @param {Object} [options]
 * @param {string} [options.apiKey] - override env NEWSAPI_KEY (useful for tests)
 * @param {number} [options.cacheTtlMs] - override default TTL (30 min)
 * @param {number} [options.dailyLimit] - override default budget ceiling (95)
 * @returns {Promise<Object>}
 */
export async function getNewsForTicker(ticker, options = {}) {
  const envCfg = tryValidateEnv();
  const apiKey = options.apiKey ?? envCfg?.NEWSAPI_KEY;
  const cacheTtlMs = options.cacheTtlMs ?? envCfg?.NEWS_CACHE_TTL_MS ?? 1800000;
  const dailyLimit = options.dailyLimit ?? envCfg?.NEWS_DAILY_LIMIT ?? 95;

  // Fail-soft: missing key (SIG-07 / P-NW-6)
  if (!apiKey) {
    return {
      ticker,
      articles: [],
      fetchedAt: new Date().toISOString(),
      ttlSeconds: 0,
      stale: false,
      available: false,
      reason: 'api_key_missing',
    };
  }

  // Cache hit path
  const now = Date.now();
  const cached = cache.get(ticker);
  if (cached && (now - cached.fetchedAt) < cacheTtlMs) {
    return {
      ticker,
      articles: cached.articles,
      fetchedAt: new Date(cached.fetchedAt).toISOString(),
      ttlSeconds: Math.floor((cacheTtlMs - (now - cached.fetchedAt)) / 1000),
      stale: false,
      available: true,
      fromCache: true,
    };
  }

  // Budget enforcement (P-NW-1)
  maybeResetBudgetForNewUtcDay();
  if (budget.used >= dailyLimit) {
    // If we have a stale cached entry, return it with stale=true
    if (cached) {
      return {
        ticker,
        articles: cached.articles,
        fetchedAt: new Date(cached.fetchedAt).toISOString(),
        ttlSeconds: 0,
        stale: true,
        available: false,
        reason: 'quota_exhausted',
        fromCache: true,
      };
    }
    return {
      ticker,
      articles: [],
      fetchedAt: new Date().toISOString(),
      ttlSeconds: 0,
      stale: false,
      available: false,
      reason: 'quota_exhausted',
    };
  }

  // Fetch from NewsAPI
  const query = buildQuery(ticker);
  const url = new URL(NEWSAPI_BASE);
  url.searchParams.set('q', query);
  url.searchParams.set('sortBy', 'publishedAt');
  url.searchParams.set('language', 'en');
  url.searchParams.set('pageSize', String(PAGE_SIZE));

  try {
    const res = await fetch(url.toString(), {
      headers: { 'X-Api-Key': apiKey },
    });
    budget.used += 1;

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      logger.warn({ ticker, status: res.status, message: body.message }, 'NewsAPI request failed');
      if (cached) {
        return {
          ticker,
          articles: cached.articles,
          fetchedAt: new Date(cached.fetchedAt).toISOString(),
          ttlSeconds: 0,
          stale: true,
          available: false,
          reason: 'upstream_error',
          errorMessage: body.message ?? `NewsAPI returned ${res.status}`,
          fromCache: true,
        };
      }
      return {
        ticker,
        articles: [],
        fetchedAt: new Date().toISOString(),
        ttlSeconds: 0,
        stale: false,
        available: false,
        reason: 'upstream_error',
        errorMessage: body.message ?? `NewsAPI returned ${res.status}`,
      };
    }

    const body = await res.json();
    const articles = (body?.articles ?? []).map(normalizeArticle);

    // Update cache
    cache.set(ticker, { articles, fetchedAt: now });

    return {
      ticker,
      articles,
      fetchedAt: new Date(now).toISOString(),
      ttlSeconds: Math.floor(cacheTtlMs / 1000),
      stale: false,
      available: true,
    };
  } catch (err) {
    logger.warn({ ticker, err: err.message }, 'NewsAPI fetch threw');
    if (cached) {
      return {
        ticker,
        articles: cached.articles,
        fetchedAt: new Date(cached.fetchedAt).toISOString(),
        ttlSeconds: 0,
        stale: true,
        available: false,
        reason: 'upstream_error',
        errorMessage: err.message,
        fromCache: true,
      };
    }
    return {
      ticker,
      articles: [],
      fetchedAt: new Date().toISOString(),
      ttlSeconds: 0,
      stale: false,
      available: false,
      reason: 'upstream_error',
      errorMessage: err.message,
    };
  }
}
