import YahooFinance from 'yahoo-finance2';
import { TRACKED_SYMBOLS, FALLBACK_PRICES, CACHE_TTL_MS } from '../config/constants.js';
import { logger } from '../middleware/logger.js';

const yf = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

let cachedQuotes = null;
let cacheTimestamp = 0;
let cacheIsLive = false; // true only when last successful populate was from Yahoo Finance

function buildQuoteFromYahoo(raw) {
  return {
    symbol: raw.symbol,
    price: raw.regularMarketPrice ?? 0,
    change: raw.regularMarketChange ?? 0,
    changePercent: raw.regularMarketChangePercent ?? 0,
    prevClose: raw.regularMarketPreviousClose ?? raw.regularMarketPrice ?? 0,
    dayHigh: raw.regularMarketDayHigh ?? null,
    dayLow: raw.regularMarketDayLow ?? null,
    volume: raw.regularMarketVolume ?? null,
    marketCap: raw.marketCap ?? null,
    shortName: raw.shortName ?? raw.symbol,
  };
}

function buildFallbackQuotes() {
  const q = {};
  for (const [symbol, price] of Object.entries(FALLBACK_PRICES)) {
    q[symbol] = {
      symbol, price, change: 0, changePercent: 0, prevClose: price,
      dayHigh: null, dayLow: null, volume: null, marketCap: null,
      shortName: symbol,
    };
  }
  return q;
}

export function isLiveData() {
  return cachedQuotes !== null
    && cacheIsLive
    && (Date.now() - cacheTimestamp) < CACHE_TTL_MS;
}

export function getCacheMetadata() {
  return {
    isLive: isLiveData(),
    cacheAge: cacheTimestamp > 0 ? Date.now() - cacheTimestamp : null,
    dataSource: !cachedQuotes ? 'none' : cacheIsLive ? 'live' : 'fallback',
  };
}

export async function getQuotes({ forceRefresh = false } = {}) {
  const now = Date.now();
  const cacheAge = now - cacheTimestamp;

  // Cache hit: within TTL — return cached data with metadata, no Yahoo fetch
  if (!forceRefresh && cachedQuotes && cacheAge < CACHE_TTL_MS) {
    return {
      quotes: cachedQuotes,
      isLive: cacheIsLive,
      cacheAge,
      dataSource: cacheIsLive ? 'cache' : 'fallback',
      warnings: cacheIsLive ? [] : ['Using fallback prices — live market data unavailable'],
    };
  }

  // Cache miss or forced refresh: attempt Yahoo Finance fetch
  const quotes = buildFallbackQuotes();
  let fetchedLive = false;

  try {
    const results = await yf.quote(TRACKED_SYMBOLS);
    for (const raw of results) {
      if (raw?.symbol) {
        quotes[raw.symbol] = buildQuoteFromYahoo(raw);
      }
    }
    fetchedLive = true;
  } catch (err) {
    logger.warn({ err: err.message }, 'Yahoo Finance fetch failed, using fallbacks');
    // If stale cache exists, prefer it over building a new fallback-only set
    if (cachedQuotes) {
      return {
        quotes: cachedQuotes,
        isLive: cacheIsLive && (now - cacheTimestamp) < CACHE_TTL_MS,
        cacheAge: now - cacheTimestamp,
        dataSource: cacheIsLive ? 'cache' : 'fallback',
        warnings: ['Using fallback prices — live market data unavailable'],
      };
    }
  }

  // Populate cache — spread to new object (immutability: never mutate the quotes object)
  cachedQuotes = { ...quotes };
  cacheTimestamp = now;
  cacheIsLive = fetchedLive;

  return {
    quotes: cachedQuotes,
    isLive: fetchedLive,
    cacheAge: 0,
    dataSource: fetchedLive ? 'live' : 'fallback',
    warnings: fetchedLive ? [] : ['Using fallback prices — live market data unavailable'],
  };
}

export async function getQuotesForSymbols(symbols) {
  if (!symbols || symbols.length === 0) return {};

  const quotes = {};
  try {
    const results = await yf.quote(symbols);
    for (const raw of results) {
      if (raw?.symbol) {
        quotes[raw.symbol] = buildQuoteFromYahoo(raw);
      }
    }
  } catch (err) {
    logger.warn({ symbols, err: err.message }, 'Quote fetch failed');
    for (const s of symbols) {
      quotes[s] = {
        symbol: s, price: 0, change: 0, changePercent: 0, prevClose: 0,
        dayHigh: null, dayLow: null, volume: null, marketCap: null, shortName: s,
      };
    }
  }
  return quotes;
}
