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
