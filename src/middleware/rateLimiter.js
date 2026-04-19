import { rateLimit } from 'express-rate-limit';

// Global limiter for all /api routes — D-08: 500 req / 15 min
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 429, message: 'Too many requests, please slow down.', code: 'RATE_LIMITED' },
});

// Quotes-specific limiter — D-09: 30 req / 60 sec (protects Yahoo Finance upstream)
export const quotesLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 429, message: 'Quote requests throttled — try again shortly.', code: 'RATE_LIMITED' },
});

// News signal limiter — protects NewsAPI 100/day upstream quota. 10 req/min per IP.
export const newsLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 429, message: 'News request throttled — try again shortly.', code: 'RATE_LIMITED' },
});

// Forecast limiter — Monte Carlo is CPU-bound. 20 req/min per IP.
export const forecastLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 429, message: 'Forecast request throttled — try again shortly.', code: 'RATE_LIMITED' },
});

// Persona import limiter — import is expensive (up to 200 personas × disk I/O).
// 5 imports / minute per IP.
// E2E suite sends >5 import requests from the same IP within a minute; NODE_ENV=test
// bypass mirrors the existing NODE_ENV-aware patterns in errorHandler.js and cors.js.
export const importLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { status: 429, message: 'Import throttled — try again in a minute.', code: 'RATE_LIMITED' },
});
