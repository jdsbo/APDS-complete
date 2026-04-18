// ─── Historical Returns Cache ────────────────────────────────────────────────
// Caches 5 years of daily log-returns per symbol on disk (data/historical-cache.json).
// Primary purpose: protect Yahoo Finance rate limits (P-MC-4) — second call within
// 24h returns cached data without a network round-trip.
//
// Shape on disk:
//   { fetchedAt: <ms>, symbols: { SPY: number[], QQQ: number[], ... } }
//
// Naming (B-5 revision): the env var gating this module is `HISTORICAL_CACHE_TTL_MS`
// (NOT `FORECAST_CACHE_TTL_MS`). The var controls the 5-year historical data cache,
// not forecast-result caching (which is deferred — see 07-CONTEXT.md Deferred Ideas).
//
// Test isolation: APDS_DATA_DIR env var overrides the default data/ path.

import { readFile, writeFile, unlink } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import YahooFinance from 'yahoo-finance2';
import { logger } from '../middleware/logger.js';
import { UpstreamError } from '../errors/AppError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.APDS_DATA_DIR ?? path.join(__dirname, '..', '..', 'data');
const CACHE_FILE = path.join(DATA_DIR, 'historical-cache.json');

// 24h default per P-MC-4. Callers (forecast route) should pass env.HISTORICAL_CACHE_TTL_MS.
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
const FIVE_YEARS_MS = 5 * 365 * 24 * 60 * 60 * 1000;

// yahoo-finance2 v3: the default export is a class — you must `new` it to call methods.
// The old "default export is a singleton" pattern (v1/v2) throws at call-time (Rule 3 fix).
// Suppress deprecation notices that spam stdout on every historical() call.
const yf = new YahooFinance({ suppressNotices: ['ripHistorical', 'yahooSurvey'] });

// Load cache file from disk; return null if the file is missing or malformed.
async function loadCache() {
  try {
    const raw = await readFile(CACHE_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function saveCache(cache) {
  await writeFile(CACHE_FILE, JSON.stringify(cache, null, 2), 'utf-8');
}

// Default fetcher — calls yahoo-finance2 historical() and returns close prices (ascending date).
async function defaultFetcher(symbol) {
  const now = Date.now();
  try {
    const results = await yf.historical(symbol, {
      period1: new Date(now - FIVE_YEARS_MS),
      period2: new Date(now),
      interval: '1d',
    });
    return results
      .map(r => r.close)
      .filter(p => Number.isFinite(p) && p > 0);
  } catch (err) {
    logger.error({ err: err.message, symbol }, 'Yahoo historical fetch failed');
    throw new UpstreamError(`Failed to fetch historical data for ${symbol}: ${err.message}`);
  }
}

// Compute daily log-returns from a close-price array: r_t = ln(P_t / P_{t-1}).
function computeLogReturns(prices) {
  const returns = [];
  for (let i = 1; i < prices.length; i++) {
    if (prices[i - 1] > 0 && prices[i] > 0) {
      returns.push(Math.log(prices[i] / prices[i - 1]));
    }
  }
  return returns;
}

/**
 * Returns an object mapping each requested symbol → array of daily log returns.
 * Reads cache first; fetches only missing or stale symbols.
 *
 * @param {string[]} symbols - tickers to fetch (e.g., ['SPY', 'QQQ'])
 * @param {{ ttlMs?: number, fetcher?: (symbol: string) => Promise<number[]> }} [options]
 *   - ttlMs: cache expiry (typically wired from env.HISTORICAL_CACHE_TTL_MS)
 *   - fetcher: dependency injection for tests (defaults to yahoo-finance2)
 * @returns {Promise<Record<string, number[]>>}
 */
export async function getHistoricalReturns(symbols, options = {}) {
  const { ttlMs = DEFAULT_TTL_MS, fetcher = defaultFetcher } = options;
  const now = Date.now();

  let cache = await loadCache();
  // If cache missing or fully stale, start fresh — but preserve the per-symbol map
  // so partial fetches still work.
  if (!cache || !cache.fetchedAt || (now - cache.fetchedAt) >= ttlMs) {
    cache = { fetchedAt: now, symbols: {} };
  }

  const result = {};
  let updated = false;
  for (const symbol of symbols) {
    const cached = cache.symbols?.[symbol];
    if (Array.isArray(cached) && cached.length > 0) {
      result[symbol] = cached;
    } else {
      const prices = await fetcher(symbol);
      const returns = computeLogReturns(prices);
      cache.symbols[symbol] = returns;
      result[symbol] = returns;
      updated = true;
    }
  }

  if (updated) {
    cache.fetchedAt = now;
    await saveCache(cache);
  }

  return result;
}

// Remove the on-disk cache file. Safe to call when no cache exists.
export async function invalidateCache() {
  try {
    await unlink(CACHE_FILE);
  } catch {
    // already gone — ignore
  }
}
